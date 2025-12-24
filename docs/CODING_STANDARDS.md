# Project Coding Standards

This document defines the coding standards and conventions for the EquiSense Web (HeatSeaker ROI Platform) project. All code must adhere to these standards.

## 1. Principles

- **Readability > cleverness**: Optimize for the next engineer (or next agent) reading the code.
- **Small, composable modules**: Avoid large files and "god objects".
- **Single source of truth**: One place for types, one for env, one for HTTP primitives, etc.
- **Consistency is a feature**: Prefer repeating known patterns over inventing new ones.
- **Refactor only when it improves clarity**: Avoid drive-by rewrites that don't change behavior.

## 2. TypeScript Standards

- **`"strict": true`**: Use strict TypeScript mode (or as strict as feasible).
- **Avoid `any`**: If unavoidable, use `unknown` + runtime narrowing first.
- **Explicit types at module boundaries**: API responses, service outputs, hook results should have explicit types.
- **Discriminated unions**: Use for success/error shapes where helpful.
- **Model nullability accurately**: Never assume non-null without a guard.

### Example

```typescript
// Good
interface ApiResponse<T> {
  success: true;
  data: T;
}

// Bad
function processData(data: any): any {
  return data;
}
```

## 3. React & Next.js Conventions (App Router)

- **Functional components only**: No class components.
- **Server-only code**: Keep secrets and privileged API calls in:
  - Next route handlers (`app/api/*`)
  - Server-only modules (no `"use client"`)
- **Client components minimal**: UI composition, state, and rendering only.
- **No data-fetching in UI components**: Use `services/` + hooks for data fetching.
- **Prefer server components**: Explicitly mark client components with `"use client"` only when necessary.

### Example

```typescript
// Good - Server component
export default async function Page() {
  const data = await fetchData(); // Server-side
  return <div>{data}</div>;
}

// Good - Client component (when needed)
'use client';
export function InteractiveButton() {
  const [count, setCount] = useState(0);
  return <button onClick={() => setCount(count + 1)}>{count}</button>;
}
```

## 4. Folder Boundaries & Organization

Enforce clear layers:

- **`src/lib/*`**: Shared primitives (env, logging, formatting, error classes)
- **`src/types/*`**: Shared TypeScript types/interfaces
- **`src/services/*`**: API clients, domain logic, business rules
- **`src/hooks/*`**: React Query / SWR hooks and client-side data coordination
- **`app/*`**: Next routes, layouts, pages (composition only)

**Rules**:
- No "misc" folders and no dumping grounds like `utils.ts` at root.
- If a file grows past ~200–300 lines, split it unless there's a strong reason not to.

### Example Structure

```
/src
  /lib
    env.ts
    http.ts
    errors.ts
  /types
    api.ts
    races.ts
  /services
    heatseaker/
      backendClient.ts
      roiMath.ts
/app
  /api
    /heatseaker
      /health/route.ts
```

## 5. HTTP / API Integration Patterns

- **Single HTTP wrapper**: All HTTP calls go through a single wrapper (fetch wrapper) that handles:
  - Timeouts
  - Status handling
  - JSON parsing
  - Consistent error shape
- **No duplicated fetch logic**: Avoid duplicated fetch logic across files.
- **Never log secrets**: Never log secrets or raw request headers.
- **Validate at boundaries**: Validate external inputs at boundaries (route handlers, server actions).

### Example

```typescript
// Good - Use shared HTTP client
import { httpRequest } from '@/src/lib/http';
const data = await httpRequest<MyType>(url, { headers });

// Bad - Duplicated fetch logic
const response = await fetch(url);
if (!response.ok) throw new Error('...');
const data = await response.json();
```

## 6. Error Handling & Observability

- **Consistent error type**: Use a consistent error type (e.g., `ApiError`) with:
  - `status`, `message`, `details?`, `cause?`
- **Fail loudly at boundary**: Return user-safe messages from API routes.
- **Structured logs**: Prefer structured logs (and redact) when logging is required.
- **Never swallow errors**: If you intentionally ignore an error, comment why.

### Example

```typescript
// Good
try {
  await riskyOperation();
} catch (error) {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: error.status }
    );
  }
  // Log unexpected errors but don't leak details
  console.error('Unexpected error:', error);
  return NextResponse.json(
    { success: false, message: 'Internal server error' },
    { status: 500 }
  );
}
```

## 7. Formatting & Linting

- **Prettier + ESLint**: Use Prettier + ESLint and keep them "boring" (no exotic rules).
- **No inline-disable comments**: Unless there is a documented reason.
- **Named exports**: Prefer named exports for helpers/services; default exports mainly for Next pages/components.

### Example

```typescript
// Good
export function computeRoi() { }
export default function Page() { }

// Bad
// eslint-disable-next-line
export const computeRoi = () => { }
```

## 8. Testing Standards

- **Tests are mandatory**: For domain logic and integration-critical code.
- **Prefer**:
  - Unit tests for pure logic (fast, deterministic)
  - Lightweight integration tests for API route handlers
- **No snapshot tests**: For business logic.
- **Readable tests**: Clear arrange/act/assert, descriptive names.

### Example

```typescript
// Good
describe('computeDailyRoiSummary', () => {
  it('should return zeros for 0 entries', () => {
    const result = computeDailyRoiSummary([], []);
    expect(result.totalBets).toBe(0);
    expect(result.roiPct).toBe(0);
  });
});
```

## 9. Dependencies & Tech Choices

- **Add dependencies only when they provide clear leverage**: Don't add libraries unnecessarily.
- **Prefer widely adopted, stable libs**: React Query/SWR, zod if needed, etc.
- **Avoid duplication**: Don't introduce multiple libraries that solve the same problem.

## 10. Documentation Standards

- **New subsystems must include docs**: Any new subsystem must include a short doc in `/docs` explaining:
  - Purpose
  - How to run / configure
  - Key decisions and invariants
- **Keep docs current**: Update docs in the same PR/commit as code changes.

## 11. Git Hygiene

- **Commit by meaningful step**: Scaffold, integration, tests, docs - not one mega commit.
- **Descriptive commit messages**: Every commit message should describe "what changed" and "why".

### Example

```
chore: migrate from Vite to Next.js

- Replace Vite scripts with Next.js scripts
- Create App Router structure
- Update dependencies

This migration enables server-side BFF routes and better
integration with the HeatSeaker backend API.
```

## 12. Agent Behavior Rules

- **No large refactors**: Do not perform large refactors unrelated to the task.
- **When uncertain**: Add a TODO and a short note in `/docs` rather than guessing.
- **Always output summary**: Always output a final summary with:
  - File tree changes
  - Scripts/deps changes
  - How to run + how to test

## Summary Checklist

Before submitting code, ensure:

- [ ] TypeScript strict mode enabled
- [ ] No `any` types (use `unknown` if needed)
- [ ] Server-only code properly isolated
- [ ] HTTP calls use shared wrapper
- [ ] Errors handled consistently
- [ ] Tests written for domain logic
- [ ] Documentation updated
- [ ] Code formatted with Prettier
- [ ] No linting errors
- [ ] Commit message is descriptive

---

**Last Updated**: 2025-01-27

