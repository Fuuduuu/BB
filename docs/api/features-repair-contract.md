<!-- Genereeritud: pnpm api. Ära muuda käsitsi. -->

# @pcbk/features-repair-contract

Sisenemispunkt: `packages/features/repair/contract.ts`

### `RemoveAreaParams`
```ts
export type RemoveAreaParams = {
    id: string;
};
```

### `RemoveAreaSchema`
```ts
export const RemoveAreaSchema: ZodType<RemoveAreaParams>;
```

### `RemoveRepairParams`
```ts
export type RemoveRepairParams = {
    id: string;
};
```

### `RemoveRepairSchema`
```ts
export const RemoveRepairSchema: ZodType<RemoveRepairParams>;
```

### `UpdateAreaParams`
```ts
export type UpdateAreaParams = {
    id: string;
    text?: string | undefined;
    shape?: "rect" | "ellipse" | undefined;
};
```

### `UpdateAreaSchema`
```ts
export const UpdateAreaSchema: ZodType<UpdateAreaParams>;
```
