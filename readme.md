# class-to-zod
Convert TypeScript classes into Zod schemas using decorators.

Supports nested models, multi-level arrays, circular references, inheritance, optional/nullable types, and advanced schema composition.

## Features

✔ @Model() decorator — register class as a Zod-compatible model

✔ @Field() decorator — attach Zod or model types

✔ Nested models

✔ Infinite nested arrays (T[], T[][], T[][][], …)

✔ Optional fields

✔ Nullable fields

✔ Combined optional + nullable

✔ Circular references

✔ Class inheritance (fields are inherited and merged)

✔ Generates real Zod schemas with full validation

✔ Zero dependencies except zod

##  Installation
``` sh
npm install class-to-zod zod

yarn add class-to-zod zod

pnpm add class-to-zod zod
```

## Quick Start

```typescript
import { Model, Field, getZodSchema } from "class-to-zod";
import { z } from "zod";

@Model()
class User {
  @Field(z.string())
  name: string;

  @Field(z.string().email())
  email: string;

  @Field(z.number())
  age: number;
}

const UserSchema = getZodSchema(User);

// Validate
UserSchema.parse({ name: "John", email: "john@mail.com", age: 20 });
```

### Basic Usage
 #### Model + Zod fields
```typescript
@Model()
class BasicUser {
  @Field(z.string())
  name: string;

  @Field(z.number())
  age: number;
}
```

#### Nested Models
```typescript
@Model()
class Address {
  @Field(z.string())
  street: string;
}

@Model()
class User {
  @Field(z.string())
  name: string;

  @Field(Address)
  address: Address;
}
```

#### Circular References

```typescript
@Model()
class Employee {
  @Field(z.string())
  name: string;

  @Field(Nullable(Manager))
  manager: Manager | null;
}

@Model()
class Manager {
  @Field(z.string())
  name: string;

  @Field([Employee])
  employees: Employee[];
}
```

✔ Supported using z.lazy() internally.

#### Arrays — including MULTI-LEVEL
##### One-level array
```typescript
@Field([z.string()])
tags: string[];
```

##### Two-level (matrix)
```typescript
@Field([[z.string()]])
matrix: string[][];
```
##### Arrays of models
```typescript
@Field([Address])
addresses: Address[];
```

##### Nested arrays of models
```typescript
@Field([[Address]])
addressMatrix: Address[][];
```

Works with any depth — [T], [[T]], [[[T]]], etc.


#### Optional Fields

```typescript
@Model()
class Profile {
  @Field(Optional(z.string()))
  nickname?: string;
}
```

#### Nullable Fields
```typescript
@Model()
class Data {
  @Field(Nullable(z.string()))
  middleName: string | null;
}
```

#### Optional + Nullable
```typescript
@Field(Optional(Nullable(z.string())))
value?: string | null;
```

#### Inheritance
```typescript
@Model()
class BaseEntity {
  @Field(z.string())
  id: string;
}

@Model()
class User extends BaseEntity {
  @Field(z.string())
  name: string;
}
```
UserSchema automatically includes id and name.

### Real-World Complex Example
```typescript
@Model()
class Review {
  @Field(z.number())
  stars: number;

  @Field(Optional(z.string()))
  comment?: string;
}

@Model()
class Product {
  @Field(z.string())
  name: string;

  @Field(z.number())
  price: number;

  @Field(Optional([Review]))
  reviews?: Review[];

  @Field([[z.string()]])
  tagGroups: string[][];

  @Field(Optional(Nullable(Product)))
  related?: Product | null;
}

// Generating Zod Schema
const ProductSchema = getZodSchema(Product);

console.log(ProductSchema.describe());
```

## Publishing Notes

This library is TypeScript-first and supports:

ESM 
Type definitions    
Works with MCP servers  
Works with Node.js and Bun


## Testing (Optional)

You can validate schemas like:
```Typescript
import { getZodSchema } from "class-to-zod";

getZodSchema(User).safeParse({
  name: "Ashraf",
  email: "mashrafkhan20161@gmail.com",
  age: 24
});
```

## Contributing

Pull requests are welcome.
Issues and feature requests are appreciated.

## License

MIT License.