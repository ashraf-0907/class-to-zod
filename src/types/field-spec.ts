import { ZodTypeAny } from "zod";

export type FieldSpec = 
    | { kind: "zod"; type: ZodTypeAny }
    | { kind: "class"; type: Function }
    | { kind: "array"; type: FieldSpec }
    | { kind: "optional"; type: FieldSpec }
    | { kind: "nullable"; type: FieldSpec };