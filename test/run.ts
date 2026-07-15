/**
 * End-to-end test suite for class-to-zod.
 *
 * Imports the ACTUAL built package from ../dist (the real published artifact),
 * so this verifies the compiled ESM output + type declarations, not just source.
 *
 * Run with:  npm test
 */
import { z } from "zod";
import {
    Model,
    Field,
    Optional,
    Nullable,
    getZodSchema,
} from "../dist/cjs/index.js";

let passed = 0;
let failed = 0;

function ok(name: string, condition: boolean) {
    if (condition) {
        passed++;
        console.log(`  ✔ ${name}`);
    } else {
        failed++;
        console.log(`  ✘ ${name}   <-- FAILED`);
    }
}

function section(title: string) {
    console.log(`\n${title}`);
}

function throws(fn: () => unknown): boolean {
    try {
        fn();
        return false;
    } catch {
        return true;
    }
}

/* ------------------------------------------------------------------ *
 * 1. Type INFERENCE — the new feature: @Field() with no argument.
 * ------------------------------------------------------------------ */
@Model()
class Profile {
    @Field() bio!: string;
    @Field() followers!: number;
}

@Model()
class InferUser {
    @Field() name!: string; // -> z.string()
    @Field() age!: number; // -> z.number()
    @Field() active!: boolean; // -> z.boolean()
    @Field() createdAt!: Date; // -> z.date()
    @Field() balance!: bigint; // -> z.bigint()
    @Field() profile!: Profile; // -> nested inferred schema
}

section("1. Type inference via @Field() (no argument)");
{
    const schema = getZodSchema(InferUser);
    const good = {
        name: "Ash",
        age: 30,
        active: true,
        createdAt: new Date(),
        balance: 10n,
        profile: { bio: "hi", followers: 5 },
    };
    ok("accepts a fully valid object", schema.safeParse(good).success);
    ok(
        "infers string (rejects number for name)",
        !schema.safeParse({ ...good, name: 123 }).success,
    );
    ok(
        "infers number (rejects string for age)",
        !schema.safeParse({ ...good, age: "x" }).success,
    );
    ok(
        "infers boolean (rejects string for active)",
        !schema.safeParse({ ...good, active: "yes" }).success,
    );
    ok(
        "infers Date (rejects string for createdAt)",
        !schema.safeParse({ ...good, createdAt: "nope" }).success,
    );
    ok(
        "infers bigint (rejects number for balance)",
        !schema.safeParse({ ...good, balance: 10 }).success,
    );
    ok(
        "infers nested @Model class (rejects bad nested)",
        !schema.safeParse({ ...good, profile: { bio: 1, followers: "x" } })
            .success,
    );
}

/* ------------------------------------------------------------------ *
 * 2. Explicit types still work and coexist with inference.
 * ------------------------------------------------------------------ */
@Model()
class MixedUser {
    @Field() name!: string; // inferred
    @Field(z.string().email()) email!: string; // explicit validation rule
    @Field([z.string()]) tags!: string[]; // explicit array
    @Field([[z.number()]]) matrix!: number[][]; // explicit multi-level array
}

section("2. Explicit types coexist with inference");
{
    const schema = getZodSchema(MixedUser);
    ok(
        "valid mixed object passes",
        schema.safeParse({
            name: "Ash",
            email: "a@b.com",
            tags: ["x", "y"],
            matrix: [[1, 2], [3]],
        }).success,
    );
    ok(
        "explicit .email() rule is enforced",
        !schema.safeParse({
            name: "Ash",
            email: "not-an-email",
            tags: [],
            matrix: [],
        }).success,
    );
    ok(
        "explicit array rejects wrong element type",
        !schema.safeParse({
            name: "Ash",
            email: "a@b.com",
            tags: [1],
            matrix: [],
        }).success,
    );
}

/* ------------------------------------------------------------------ *
 * 3. Optional / Nullable / combined.
 * ------------------------------------------------------------------ */
@Model()
class OptNull {
    @Field(z.string()) id!: string;
    @Field(Optional(z.string())) nickname?: string;
    @Field(Nullable(z.string())) middle!: string | null;
    @Field(Optional(Nullable(z.string()))) note?: string | null;
}

section("3. Optional / Nullable / combined");
{
    const schema = getZodSchema(OptNull);
    ok("optional field may be omitted", schema.safeParse({ id: "1", middle: null }).success);
    ok("nullable field accepts null", schema.safeParse({ id: "1", middle: null }).success);
    ok(
        "optional+nullable accepts null and omission",
        schema.safeParse({ id: "1", middle: "x", note: null }).success,
    );
    ok("required non-null field rejects null", !schema.safeParse({ id: "1", middle: undefined }).success);
}

/* ------------------------------------------------------------------ *
 * 4. Inheritance — fields merge across the prototype chain.
 * ------------------------------------------------------------------ */
@Model()
class BaseEntity {
    @Field() id!: string;
}
@Model()
class ChildUser extends BaseEntity {
    @Field() name!: string;
}

section("4. Inheritance (fields inherited + merged)");
{
    const schema = getZodSchema(ChildUser);
    ok("child includes inherited id + own name", schema.safeParse({ id: "1", name: "Ash" }).success);
    ok("missing inherited field fails", !schema.safeParse({ name: "Ash" }).success);
}

/* ------------------------------------------------------------------ *
 * 5. Circular / recursive references via lazy thunks `() => Class`.
 *
 *    Mutual recursion between two classes declared in one file: the
 *    cross-references use array + thunk form. Arrays keep TypeScript from
 *    emitting an eager `design:type` class reference (it erases to `Array`),
 *    and the `() => Class` thunk defers resolution to schema-build time.
 * ------------------------------------------------------------------ */
@Model()
class Manager {
    @Field() name!: string;
    @Field([() => Employee]) reports!: Employee[]; // forward ref, declared below
}
@Model()
class Employee {
    @Field() name!: string;
    @Field([() => Manager]) managers!: Manager[];
}

section("5. Circular / recursive references (lazy thunks)");
{
    const schema = getZodSchema(Manager);
    ok(
        "recursive structure validates",
        schema.safeParse({
            name: "Boss",
            reports: [{ name: "Ash", managers: [{ name: "Boss", reports: [] }] }],
        }).success,
    );
    ok(
        "invalid deeply-nested value fails",
        !schema.safeParse({
            name: "Boss",
            reports: [{ name: "Ash", managers: [{ name: 999, reports: [] }] }],
        }).success,
    );
}

/* Self-referential recursion (a tree) — also via a lazy thunk. */
@Model()
class TreeNode {
    @Field() label!: string;
    @Field(Optional([() => TreeNode])) children?: TreeNode[];
}
{
    const schema = getZodSchema(TreeNode);
    ok(
        "self-referential tree validates arbitrary depth",
        schema.safeParse({
            label: "root",
            children: [{ label: "a", children: [{ label: "a1" }] }, { label: "b" }],
        }).success,
    );
    ok(
        "self-referential tree rejects bad deep node",
        !schema.safeParse({
            label: "root",
            children: [{ label: "a", children: [{ label: 123 }] }],
        }).success,
    );
}

/* ------------------------------------------------------------------ *
 * 6. Clear errors when inference is impossible (unions, raw arrays).
 * ------------------------------------------------------------------ */
section("6. Un-inferable types throw a clear error");
{
    ok(
        "@Field() on a union type throws",
        throws(() => {
            @Model()
            class BadUnion {
                @Field() weird!: string | number; // design:type = Object
            }
            return BadUnion;
        }),
    );
    ok(
        "@Field() on a bare array throws (element type erased)",
        throws(() => {
            @Model()
            class BadArray {
                @Field() list!: string[]; // design:type = Array
            }
            return BadArray;
        }),
    );
}

/* ------------------------------------------------------------------ *
 * Summary
 * ------------------------------------------------------------------ */
console.log(`\n${"=".repeat(48)}`);
console.log(`  RESULT: ${passed} passed, ${failed} failed`);
console.log(`${"=".repeat(48)}`);
if (failed > 0) {
    process.exit(1);
}
