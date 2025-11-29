import { z , ZodTypeAny } from "zod";
import { FieldSpec, FieldType } from "./types";

type FieldInput = FieldType | FieldSpec;

const modelFieldsLookup: Map<any, Record<string, FieldSpec>> = new Map<any, Record<string, FieldSpec>>();

export function Model(): ClassDecorator {
    return (constructor: Function) => {
        const prototype = constructor.prototype;

        if (!modelFieldsLookup.has(prototype)) {
            modelFieldsLookup.set(prototype, {});
        }
    };
}

export function Field(fieldType: FieldInput): PropertyDecorator {
    return (target: any, propertyKey: string | symbol) => {
        const prototype = target;

        if (!modelFieldsLookup.has(prototype)) {
            modelFieldsLookup.set(prototype, {});
        }

        const fields = modelFieldsLookup.get(prototype)!;
        fields[propertyKey.toString()] = makeFieldSpec(fieldType);
    };
}

function makeFieldSpec(fieldType: FieldInput): FieldSpec {

    let fieldSpec: FieldSpec = null;

    if (isFieldSpec(fieldType)) {
        fieldSpec = fieldType;
    }

    else if (Array.isArray(fieldType)) {
        fieldSpec = getArrayFieldSpec(fieldType);
    }

    else if (
        typeof fieldType === "function" &&
        modelFieldsLookup.has(fieldType.prototype)
    ) {
        fieldSpec = getClassFieldSpec(fieldType);
    }

    else {
        fieldSpec = getZodFieldSpec(fieldType);
    }

    return fieldSpec;

}

function getArrayFieldSpec(fieldType: [FieldType]) : FieldSpec{
    let fieldSpec : FieldSpec =  null;
    if (fieldType.length == 1) {
        fieldSpec  = {
            kind: "array",
            type: makeFieldSpec(fieldType[0]),
        };
    } else {
        throw new Error("Array field must have exactly one element");
    }
    return fieldSpec;
}

function getClassFieldSpec(fieldType: Function): FieldSpec {
    const fieldSpec: FieldSpec = {
        kind: "class",
        type: fieldType,
    };
    return fieldSpec;
}

function getZodFieldSpec(fieldType: Function | ZodTypeAny): FieldSpec {
    const fieldSpec: FieldSpec = {
        kind: "zod",
        type: fieldType as ZodTypeAny,
    };
    return fieldSpec;
}

export function Optional(type: FieldType): FieldSpec {
    return {
        kind: "optional",
        type: makeFieldSpec(type),
    };
}

export function Nullable(type: FieldType): FieldSpec {
    return {
        kind: "nullable",
        type: makeFieldSpec(type),
    };
}

function isFieldSpec(obj: any): obj is FieldSpec {
    return obj && typeof obj === "object" && "kind" in obj && "type" in obj;
}

export function getZodSchema(cls: Function): ZodTypeAny {
    const shape: Record<string, ZodTypeAny> = {};

    let proto: any = cls.prototype;

    while (proto && proto !== Object.prototype) {
        const fields = modelFieldsLookup.get(proto);
        if (fields) {
            for (const [fieldName, fieldSpec] of Object.entries(fields)) {
                if (!shape[fieldName]) {
                    shape[fieldName] = buildZodSchemaFromSpec(fieldSpec);
                }
            }
        }
        proto = Object.getPrototypeOf(proto);
    }

    return z.object(shape);
}

function buildZodSchemaFromSpec(spec: FieldSpec): ZodTypeAny {
    let fieldType: ZodTypeAny = null;
    switch (spec.kind) {
        case "zod":
            fieldType = spec.type;
            break;

        case "class":
            fieldType = z.lazy(() => getZodSchema(spec.type));
            break;

        case "array":
            fieldType = z.array(buildZodSchemaFromSpec(spec.type));
            break;

        case "optional":
            fieldType = buildZodSchemaFromSpec(spec.type).optional();
            break;

        case "nullable":
            fieldType = buildZodSchemaFromSpec(spec.type).nullable();
            break;
    }

    return fieldType;
}