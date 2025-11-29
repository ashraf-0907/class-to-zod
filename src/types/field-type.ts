import { ZodTypeAny } from "zod";

export type FieldType = ZodTypeAny | Function | [FieldType];