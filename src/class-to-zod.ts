import "reflect-metadata";
import { z , ZodTypeAny } from "zod";
import { FieldSpec, FieldType } from "./types/index.js";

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

export function Field(fieldType?: FieldInput): PropertyDecorator {
    return (target: any, propertyKey: string | symbol) => {
        const prototype = target;

        if (!modelFieldsLookup.has(prototype)) {
            modelFieldsLookup.set(prototype, {});
        }

        const resolved =
            fieldType === undefined
                ? inferFieldSpec(target, propertyKey)
                : makeFieldSpec(fieldType);

        const fields = modelFieldsLookup.get(prototype)!;
        fields[propertyKey.toString()] = resolved;
    };
}

function inferFieldSpec(target: any, propertyKey: string | symbol): FieldSpec {
    const designType: Function | undefined = Reflect.getMetadata(
        "design:type",
        target,
        propertyKey,
    );

    if (!designType) {
        throw new Error(
            `@Field() on "${String(propertyKey)}" could not infer a type. ` +
                `Ensure "emitDecoratorMetadata" is enabled in tsconfig, or pass an explicit type, e.g. @Field(z.string()).`,
        );
    }

    switch (designType) {
        case String:
            return { kind: "zod", type: z.string() };
        case Number:
            return { kind: "zod", type: z.number() };
        case Boolean:
            return { kind: "zod", type: z.boolean() };
        case Date:
            return { kind: "zod", type: z.date() };
        case BigInt:
            return { kind: "zod", type: z.bigint() };
    }

    // Types metadata reports as "Object" cover interfaces, unions, `any`, and
    // arrays whose element type is erased — none of which we can infer.
    if (designType === Object || designType === Array || designType === Function) {
        throw new Error(
            `@Field() on "${String(propertyKey)}" inferred an unsupported type. ` +
                `Arrays, unions, and validation rules can't be inferred — pass an explicit type, ` +
                `e.g. @Field([Item]) or @Field(z.string().email()).`,
        );
    }

    // Any remaining named constructor is treated as a nested @Model class.
    // The check is deferred to build time (schemas are lazy), so the nested
    // class may be declared later in the file than this reference.
    if (typeof designType === "function") {
        return getClassFieldSpec(designType);
    }

    throw new Error(
        `@Field() on "${String(propertyKey)}" inferred an unsupported type "${designType}". ` +
            `Pass an explicit type, e.g. @Field(z.string()).`,
    );
}

function makeFieldSpec(fieldType: FieldInput): FieldSpec {

    let fieldSpec: FieldSpec = null;

    if (isFieldSpec(fieldType)) {
        fieldSpec = fieldType;
    }

    else if (Array.isArray(fieldType)) {
        fieldSpec = getArrayFieldSpec(fieldType);
    }

    // Lazy thunk: `() => SomeModelClass`. Arrow functions have no `prototype`,
    // which is how we tell a thunk apart from a class reference. Thunks let you
    // reference a class that is declared later in the file — the key to making
    // circular references work without a temporal-dead-zone error.
    else if (typeof fieldType === "function" && fieldType.prototype === undefined) {
        fieldSpec = getClassFieldSpec(fieldType);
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

export function Optional(type: FieldInput): FieldSpec {
    return {
        kind: "optional",
        type: makeFieldSpec(type),
    };
}

export function Nullable(type: FieldInput): FieldSpec {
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
            fieldType = z.lazy(() => {
                // `spec.type` is either a class reference or a lazy thunk
                // (`() => Class`). Thunks have no `prototype`; call them now —
                // by build time the referenced class is guaranteed defined.
                const target: any = spec.type;
                const cls =
                    typeof target === "function" && target.prototype === undefined
                        ? target()
                        : target;
                return getZodSchema(cls);
            });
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