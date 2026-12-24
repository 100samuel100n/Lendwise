
/**
 * Client
**/

import * as runtime from './runtime/library.js';
import $Types = runtime.Types // general types
import $Public = runtime.Types.Public
import $Utils = runtime.Types.Utils
import $Extensions = runtime.Types.Extensions
import $Result = runtime.Types.Result

export type PrismaPromise<T> = $Public.PrismaPromise<T>


/**
 * Model ProtectedIdentifier
 * 
 */
export type ProtectedIdentifier = $Result.DefaultSelection<Prisma.$ProtectedIdentifierPayload>
/**
 * Model VaultAccessEvent
 * 
 */
export type VaultAccessEvent = $Result.DefaultSelection<Prisma.$VaultAccessEventPayload>

/**
 * ##  Prisma Client ʲˢ
 * 
 * Type-safe database client for TypeScript & Node.js
 * @example
 * ```
 * const prisma = new PrismaClient()
 * // Fetch zero or more ProtectedIdentifiers
 * const protectedIdentifiers = await prisma.protectedIdentifier.findMany()
 * ```
 *
 * 
 * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client).
 */
export class PrismaClient<
  ClientOptions extends Prisma.PrismaClientOptions = Prisma.PrismaClientOptions,
  U = 'log' extends keyof ClientOptions ? ClientOptions['log'] extends Array<Prisma.LogLevel | Prisma.LogDefinition> ? Prisma.GetEvents<ClientOptions['log']> : never : never,
  ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs
> {
  [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['other'] }

    /**
   * ##  Prisma Client ʲˢ
   * 
   * Type-safe database client for TypeScript & Node.js
   * @example
   * ```
   * const prisma = new PrismaClient()
   * // Fetch zero or more ProtectedIdentifiers
   * const protectedIdentifiers = await prisma.protectedIdentifier.findMany()
   * ```
   *
   * 
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client).
   */

  constructor(optionsArg ?: Prisma.Subset<ClientOptions, Prisma.PrismaClientOptions>);
  $on<V extends U>(eventType: V, callback: (event: V extends 'query' ? Prisma.QueryEvent : Prisma.LogEvent) => void): void;

  /**
   * Connect with the database
   */
  $connect(): $Utils.JsPromise<void>;

  /**
   * Disconnect from the database
   */
  $disconnect(): $Utils.JsPromise<void>;

  /**
   * Add a middleware
   * @deprecated since 4.16.0. For new code, prefer client extensions instead.
   * @see https://pris.ly/d/extensions
   */
  $use(cb: Prisma.Middleware): void

/**
   * Executes a prepared raw query and returns the number of affected rows.
   * @example
   * ```
   * const result = await prisma.$executeRaw`UPDATE User SET cool = ${true} WHERE email = ${'user@email.com'};`
   * ```
   * 
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/raw-database-access).
   */
  $executeRaw<T = unknown>(query: TemplateStringsArray | Prisma.Sql, ...values: any[]): Prisma.PrismaPromise<number>;

  /**
   * Executes a raw query and returns the number of affected rows.
   * Susceptible to SQL injections, see documentation.
   * @example
   * ```
   * const result = await prisma.$executeRawUnsafe('UPDATE User SET cool = $1 WHERE email = $2 ;', true, 'user@email.com')
   * ```
   * 
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/raw-database-access).
   */
  $executeRawUnsafe<T = unknown>(query: string, ...values: any[]): Prisma.PrismaPromise<number>;

  /**
   * Performs a prepared raw query and returns the `SELECT` data.
   * @example
   * ```
   * const result = await prisma.$queryRaw`SELECT * FROM User WHERE id = ${1} OR email = ${'user@email.com'};`
   * ```
   * 
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/raw-database-access).
   */
  $queryRaw<T = unknown>(query: TemplateStringsArray | Prisma.Sql, ...values: any[]): Prisma.PrismaPromise<T>;

  /**
   * Performs a raw query and returns the `SELECT` data.
   * Susceptible to SQL injections, see documentation.
   * @example
   * ```
   * const result = await prisma.$queryRawUnsafe('SELECT * FROM User WHERE id = $1 OR email = $2;', 1, 'user@email.com')
   * ```
   * 
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/raw-database-access).
   */
  $queryRawUnsafe<T = unknown>(query: string, ...values: any[]): Prisma.PrismaPromise<T>;


  /**
   * Allows the running of a sequence of read/write operations that are guaranteed to either succeed or fail as a whole.
   * @example
   * ```
   * const [george, bob, alice] = await prisma.$transaction([
   *   prisma.user.create({ data: { name: 'George' } }),
   *   prisma.user.create({ data: { name: 'Bob' } }),
   *   prisma.user.create({ data: { name: 'Alice' } }),
   * ])
   * ```
   * 
   * Read more in our [docs](https://www.prisma.io/docs/concepts/components/prisma-client/transactions).
   */
  $transaction<P extends Prisma.PrismaPromise<any>[]>(arg: [...P], options?: { isolationLevel?: Prisma.TransactionIsolationLevel }): $Utils.JsPromise<runtime.Types.Utils.UnwrapTuple<P>>

  $transaction<R>(fn: (prisma: Omit<PrismaClient, runtime.ITXClientDenyList>) => $Utils.JsPromise<R>, options?: { maxWait?: number, timeout?: number, isolationLevel?: Prisma.TransactionIsolationLevel }): $Utils.JsPromise<R>


  $extends: $Extensions.ExtendsHook<"extends", Prisma.TypeMapCb, ExtArgs>

      /**
   * `prisma.protectedIdentifier`: Exposes CRUD operations for the **ProtectedIdentifier** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more ProtectedIdentifiers
    * const protectedIdentifiers = await prisma.protectedIdentifier.findMany()
    * ```
    */
  get protectedIdentifier(): Prisma.ProtectedIdentifierDelegate<ExtArgs>;

  /**
   * `prisma.vaultAccessEvent`: Exposes CRUD operations for the **VaultAccessEvent** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more VaultAccessEvents
    * const vaultAccessEvents = await prisma.vaultAccessEvent.findMany()
    * ```
    */
  get vaultAccessEvent(): Prisma.VaultAccessEventDelegate<ExtArgs>;
}

export namespace Prisma {
  export import DMMF = runtime.DMMF

  export type PrismaPromise<T> = $Public.PrismaPromise<T>

  /**
   * Validator
   */
  export import validator = runtime.Public.validator

  /**
   * Prisma Errors
   */
  export import PrismaClientKnownRequestError = runtime.PrismaClientKnownRequestError
  export import PrismaClientUnknownRequestError = runtime.PrismaClientUnknownRequestError
  export import PrismaClientRustPanicError = runtime.PrismaClientRustPanicError
  export import PrismaClientInitializationError = runtime.PrismaClientInitializationError
  export import PrismaClientValidationError = runtime.PrismaClientValidationError
  export import NotFoundError = runtime.NotFoundError

  /**
   * Re-export of sql-template-tag
   */
  export import sql = runtime.sqltag
  export import empty = runtime.empty
  export import join = runtime.join
  export import raw = runtime.raw
  export import Sql = runtime.Sql



  /**
   * Decimal.js
   */
  export import Decimal = runtime.Decimal

  export type DecimalJsLike = runtime.DecimalJsLike

  /**
   * Metrics 
   */
  export type Metrics = runtime.Metrics
  export type Metric<T> = runtime.Metric<T>
  export type MetricHistogram = runtime.MetricHistogram
  export type MetricHistogramBucket = runtime.MetricHistogramBucket

  /**
  * Extensions
  */
  export import Extension = $Extensions.UserArgs
  export import getExtensionContext = runtime.Extensions.getExtensionContext
  export import Args = $Public.Args
  export import Payload = $Public.Payload
  export import Result = $Public.Result
  export import Exact = $Public.Exact

  /**
   * Prisma Client JS version: 5.22.0
   * Query Engine version: 605197351a3c8bdd595af2d2a9bc3025bca48ea2
   */
  export type PrismaVersion = {
    client: string
  }

  export const prismaVersion: PrismaVersion 

  /**
   * Utility Types
   */


  export import JsonObject = runtime.JsonObject
  export import JsonArray = runtime.JsonArray
  export import JsonValue = runtime.JsonValue
  export import InputJsonObject = runtime.InputJsonObject
  export import InputJsonArray = runtime.InputJsonArray
  export import InputJsonValue = runtime.InputJsonValue

  /**
   * Types of the values used to represent different kinds of `null` values when working with JSON fields.
   * 
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  namespace NullTypes {
    /**
    * Type of `Prisma.DbNull`.
    * 
    * You cannot use other instances of this class. Please use the `Prisma.DbNull` value.
    * 
    * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
    */
    class DbNull {
      private DbNull: never
      private constructor()
    }

    /**
    * Type of `Prisma.JsonNull`.
    * 
    * You cannot use other instances of this class. Please use the `Prisma.JsonNull` value.
    * 
    * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
    */
    class JsonNull {
      private JsonNull: never
      private constructor()
    }

    /**
    * Type of `Prisma.AnyNull`.
    * 
    * You cannot use other instances of this class. Please use the `Prisma.AnyNull` value.
    * 
    * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
    */
    class AnyNull {
      private AnyNull: never
      private constructor()
    }
  }

  /**
   * Helper for filtering JSON entries that have `null` on the database (empty on the db)
   * 
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  export const DbNull: NullTypes.DbNull

  /**
   * Helper for filtering JSON entries that have JSON `null` values (not empty on the db)
   * 
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  export const JsonNull: NullTypes.JsonNull

  /**
   * Helper for filtering JSON entries that are `Prisma.DbNull` or `Prisma.JsonNull`
   * 
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  export const AnyNull: NullTypes.AnyNull

  type SelectAndInclude = {
    select: any
    include: any
  }

  type SelectAndOmit = {
    select: any
    omit: any
  }

  /**
   * Get the type of the value, that the Promise holds.
   */
  export type PromiseType<T extends PromiseLike<any>> = T extends PromiseLike<infer U> ? U : T;

  /**
   * Get the return type of a function which returns a Promise.
   */
  export type PromiseReturnType<T extends (...args: any) => $Utils.JsPromise<any>> = PromiseType<ReturnType<T>>

  /**
   * From T, pick a set of properties whose keys are in the union K
   */
  type Prisma__Pick<T, K extends keyof T> = {
      [P in K]: T[P];
  };


  export type Enumerable<T> = T | Array<T>;

  export type RequiredKeys<T> = {
    [K in keyof T]-?: {} extends Prisma__Pick<T, K> ? never : K
  }[keyof T]

  export type TruthyKeys<T> = keyof {
    [K in keyof T as T[K] extends false | undefined | null ? never : K]: K
  }

  export type TrueKeys<T> = TruthyKeys<Prisma__Pick<T, RequiredKeys<T>>>

  /**
   * Subset
   * @desc From `T` pick properties that exist in `U`. Simple version of Intersection
   */
  export type Subset<T, U> = {
    [key in keyof T]: key extends keyof U ? T[key] : never;
  };

  /**
   * SelectSubset
   * @desc From `T` pick properties that exist in `U`. Simple version of Intersection.
   * Additionally, it validates, if both select and include are present. If the case, it errors.
   */
  export type SelectSubset<T, U> = {
    [key in keyof T]: key extends keyof U ? T[key] : never
  } &
    (T extends SelectAndInclude
      ? 'Please either choose `select` or `include`.'
      : T extends SelectAndOmit
        ? 'Please either choose `select` or `omit`.'
        : {})

  /**
   * Subset + Intersection
   * @desc From `T` pick properties that exist in `U` and intersect `K`
   */
  export type SubsetIntersection<T, U, K> = {
    [key in keyof T]: key extends keyof U ? T[key] : never
  } &
    K

  type Without<T, U> = { [P in Exclude<keyof T, keyof U>]?: never };

  /**
   * XOR is needed to have a real mutually exclusive union type
   * https://stackoverflow.com/questions/42123407/does-typescript-support-mutually-exclusive-types
   */
  type XOR<T, U> =
    T extends object ?
    U extends object ?
      (Without<T, U> & U) | (Without<U, T> & T)
    : U : T


  /**
   * Is T a Record?
   */
  type IsObject<T extends any> = T extends Array<any>
  ? False
  : T extends Date
  ? False
  : T extends Uint8Array
  ? False
  : T extends BigInt
  ? False
  : T extends object
  ? True
  : False


  /**
   * If it's T[], return T
   */
  export type UnEnumerate<T extends unknown> = T extends Array<infer U> ? U : T

  /**
   * From ts-toolbelt
   */

  type __Either<O extends object, K extends Key> = Omit<O, K> &
    {
      // Merge all but K
      [P in K]: Prisma__Pick<O, P & keyof O> // With K possibilities
    }[K]

  type EitherStrict<O extends object, K extends Key> = Strict<__Either<O, K>>

  type EitherLoose<O extends object, K extends Key> = ComputeRaw<__Either<O, K>>

  type _Either<
    O extends object,
    K extends Key,
    strict extends Boolean
  > = {
    1: EitherStrict<O, K>
    0: EitherLoose<O, K>
  }[strict]

  type Either<
    O extends object,
    K extends Key,
    strict extends Boolean = 1
  > = O extends unknown ? _Either<O, K, strict> : never

  export type Union = any

  type PatchUndefined<O extends object, O1 extends object> = {
    [K in keyof O]: O[K] extends undefined ? At<O1, K> : O[K]
  } & {}

  /** Helper Types for "Merge" **/
  export type IntersectOf<U extends Union> = (
    U extends unknown ? (k: U) => void : never
  ) extends (k: infer I) => void
    ? I
    : never

  export type Overwrite<O extends object, O1 extends object> = {
      [K in keyof O]: K extends keyof O1 ? O1[K] : O[K];
  } & {};

  type _Merge<U extends object> = IntersectOf<Overwrite<U, {
      [K in keyof U]-?: At<U, K>;
  }>>;

  type Key = string | number | symbol;
  type AtBasic<O extends object, K extends Key> = K extends keyof O ? O[K] : never;
  type AtStrict<O extends object, K extends Key> = O[K & keyof O];
  type AtLoose<O extends object, K extends Key> = O extends unknown ? AtStrict<O, K> : never;
  export type At<O extends object, K extends Key, strict extends Boolean = 1> = {
      1: AtStrict<O, K>;
      0: AtLoose<O, K>;
  }[strict];

  export type ComputeRaw<A extends any> = A extends Function ? A : {
    [K in keyof A]: A[K];
  } & {};

  export type OptionalFlat<O> = {
    [K in keyof O]?: O[K];
  } & {};

  type _Record<K extends keyof any, T> = {
    [P in K]: T;
  };

  // cause typescript not to expand types and preserve names
  type NoExpand<T> = T extends unknown ? T : never;

  // this type assumes the passed object is entirely optional
  type AtLeast<O extends object, K extends string> = NoExpand<
    O extends unknown
    ? | (K extends keyof O ? { [P in K]: O[P] } & O : O)
      | {[P in keyof O as P extends K ? K : never]-?: O[P]} & O
    : never>;

  type _Strict<U, _U = U> = U extends unknown ? U & OptionalFlat<_Record<Exclude<Keys<_U>, keyof U>, never>> : never;

  export type Strict<U extends object> = ComputeRaw<_Strict<U>>;
  /** End Helper Types for "Merge" **/

  export type Merge<U extends object> = ComputeRaw<_Merge<Strict<U>>>;

  /**
  A [[Boolean]]
  */
  export type Boolean = True | False

  // /**
  // 1
  // */
  export type True = 1

  /**
  0
  */
  export type False = 0

  export type Not<B extends Boolean> = {
    0: 1
    1: 0
  }[B]

  export type Extends<A1 extends any, A2 extends any> = [A1] extends [never]
    ? 0 // anything `never` is false
    : A1 extends A2
    ? 1
    : 0

  export type Has<U extends Union, U1 extends Union> = Not<
    Extends<Exclude<U1, U>, U1>
  >

  export type Or<B1 extends Boolean, B2 extends Boolean> = {
    0: {
      0: 0
      1: 1
    }
    1: {
      0: 1
      1: 1
    }
  }[B1][B2]

  export type Keys<U extends Union> = U extends unknown ? keyof U : never

  type Cast<A, B> = A extends B ? A : B;

  export const type: unique symbol;



  /**
   * Used by group by
   */

  export type GetScalarType<T, O> = O extends object ? {
    [P in keyof T]: P extends keyof O
      ? O[P]
      : never
  } : never

  type FieldPaths<
    T,
    U = Omit<T, '_avg' | '_sum' | '_count' | '_min' | '_max'>
  > = IsObject<T> extends True ? U : T

  type GetHavingFields<T> = {
    [K in keyof T]: Or<
      Or<Extends<'OR', K>, Extends<'AND', K>>,
      Extends<'NOT', K>
    > extends True
      ? // infer is only needed to not hit TS limit
        // based on the brilliant idea of Pierre-Antoine Mills
        // https://github.com/microsoft/TypeScript/issues/30188#issuecomment-478938437
        T[K] extends infer TK
        ? GetHavingFields<UnEnumerate<TK> extends object ? Merge<UnEnumerate<TK>> : never>
        : never
      : {} extends FieldPaths<T[K]>
      ? never
      : K
  }[keyof T]

  /**
   * Convert tuple to union
   */
  type _TupleToUnion<T> = T extends (infer E)[] ? E : never
  type TupleToUnion<K extends readonly any[]> = _TupleToUnion<K>
  type MaybeTupleToUnion<T> = T extends any[] ? TupleToUnion<T> : T

  /**
   * Like `Pick`, but additionally can also accept an array of keys
   */
  type PickEnumerable<T, K extends Enumerable<keyof T> | keyof T> = Prisma__Pick<T, MaybeTupleToUnion<K>>

  /**
   * Exclude all keys with underscores
   */
  type ExcludeUnderscoreKeys<T extends string> = T extends `_${string}` ? never : T


  export type FieldRef<Model, FieldType> = runtime.FieldRef<Model, FieldType>

  type FieldRefInputType<Model, FieldType> = Model extends never ? never : FieldRef<Model, FieldType>


  export const ModelName: {
    ProtectedIdentifier: 'ProtectedIdentifier',
    VaultAccessEvent: 'VaultAccessEvent'
  };

  export type ModelName = (typeof ModelName)[keyof typeof ModelName]


  export type Datasources = {
    db?: Datasource
  }

  interface TypeMapCb extends $Utils.Fn<{extArgs: $Extensions.InternalArgs, clientOptions: PrismaClientOptions }, $Utils.Record<string, any>> {
    returns: Prisma.TypeMap<this['params']['extArgs'], this['params']['clientOptions']>
  }

  export type TypeMap<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, ClientOptions = {}> = {
    meta: {
      modelProps: "protectedIdentifier" | "vaultAccessEvent"
      txIsolationLevel: Prisma.TransactionIsolationLevel
    }
    model: {
      ProtectedIdentifier: {
        payload: Prisma.$ProtectedIdentifierPayload<ExtArgs>
        fields: Prisma.ProtectedIdentifierFieldRefs
        operations: {
          findUnique: {
            args: Prisma.ProtectedIdentifierFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ProtectedIdentifierPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.ProtectedIdentifierFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ProtectedIdentifierPayload>
          }
          findFirst: {
            args: Prisma.ProtectedIdentifierFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ProtectedIdentifierPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.ProtectedIdentifierFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ProtectedIdentifierPayload>
          }
          findMany: {
            args: Prisma.ProtectedIdentifierFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ProtectedIdentifierPayload>[]
          }
          create: {
            args: Prisma.ProtectedIdentifierCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ProtectedIdentifierPayload>
          }
          createMany: {
            args: Prisma.ProtectedIdentifierCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.ProtectedIdentifierCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ProtectedIdentifierPayload>[]
          }
          delete: {
            args: Prisma.ProtectedIdentifierDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ProtectedIdentifierPayload>
          }
          update: {
            args: Prisma.ProtectedIdentifierUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ProtectedIdentifierPayload>
          }
          deleteMany: {
            args: Prisma.ProtectedIdentifierDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.ProtectedIdentifierUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          upsert: {
            args: Prisma.ProtectedIdentifierUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ProtectedIdentifierPayload>
          }
          aggregate: {
            args: Prisma.ProtectedIdentifierAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateProtectedIdentifier>
          }
          groupBy: {
            args: Prisma.ProtectedIdentifierGroupByArgs<ExtArgs>
            result: $Utils.Optional<ProtectedIdentifierGroupByOutputType>[]
          }
          count: {
            args: Prisma.ProtectedIdentifierCountArgs<ExtArgs>
            result: $Utils.Optional<ProtectedIdentifierCountAggregateOutputType> | number
          }
        }
      }
      VaultAccessEvent: {
        payload: Prisma.$VaultAccessEventPayload<ExtArgs>
        fields: Prisma.VaultAccessEventFieldRefs
        operations: {
          findUnique: {
            args: Prisma.VaultAccessEventFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$VaultAccessEventPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.VaultAccessEventFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$VaultAccessEventPayload>
          }
          findFirst: {
            args: Prisma.VaultAccessEventFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$VaultAccessEventPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.VaultAccessEventFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$VaultAccessEventPayload>
          }
          findMany: {
            args: Prisma.VaultAccessEventFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$VaultAccessEventPayload>[]
          }
          create: {
            args: Prisma.VaultAccessEventCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$VaultAccessEventPayload>
          }
          createMany: {
            args: Prisma.VaultAccessEventCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.VaultAccessEventCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$VaultAccessEventPayload>[]
          }
          delete: {
            args: Prisma.VaultAccessEventDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$VaultAccessEventPayload>
          }
          update: {
            args: Prisma.VaultAccessEventUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$VaultAccessEventPayload>
          }
          deleteMany: {
            args: Prisma.VaultAccessEventDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.VaultAccessEventUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          upsert: {
            args: Prisma.VaultAccessEventUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$VaultAccessEventPayload>
          }
          aggregate: {
            args: Prisma.VaultAccessEventAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateVaultAccessEvent>
          }
          groupBy: {
            args: Prisma.VaultAccessEventGroupByArgs<ExtArgs>
            result: $Utils.Optional<VaultAccessEventGroupByOutputType>[]
          }
          count: {
            args: Prisma.VaultAccessEventCountArgs<ExtArgs>
            result: $Utils.Optional<VaultAccessEventCountAggregateOutputType> | number
          }
        }
      }
    }
  } & {
    other: {
      payload: any
      operations: {
        $executeRaw: {
          args: [query: TemplateStringsArray | Prisma.Sql, ...values: any[]],
          result: any
        }
        $executeRawUnsafe: {
          args: [query: string, ...values: any[]],
          result: any
        }
        $queryRaw: {
          args: [query: TemplateStringsArray | Prisma.Sql, ...values: any[]],
          result: any
        }
        $queryRawUnsafe: {
          args: [query: string, ...values: any[]],
          result: any
        }
      }
    }
  }
  export const defineExtension: $Extensions.ExtendsHook<"define", Prisma.TypeMapCb, $Extensions.DefaultArgs>
  export type DefaultPrismaClient = PrismaClient
  export type ErrorFormat = 'pretty' | 'colorless' | 'minimal'
  export interface PrismaClientOptions {
    /**
     * Overwrites the datasource url from your schema.prisma file
     */
    datasources?: Datasources
    /**
     * Overwrites the datasource url from your schema.prisma file
     */
    datasourceUrl?: string
    /**
     * @default "colorless"
     */
    errorFormat?: ErrorFormat
    /**
     * @example
     * ```
     * // Defaults to stdout
     * log: ['query', 'info', 'warn', 'error']
     * 
     * // Emit as events
     * log: [
     *   { emit: 'stdout', level: 'query' },
     *   { emit: 'stdout', level: 'info' },
     *   { emit: 'stdout', level: 'warn' }
     *   { emit: 'stdout', level: 'error' }
     * ]
     * ```
     * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/logging#the-log-option).
     */
    log?: (LogLevel | LogDefinition)[]
    /**
     * The default values for transactionOptions
     * maxWait ?= 2000
     * timeout ?= 5000
     */
    transactionOptions?: {
      maxWait?: number
      timeout?: number
      isolationLevel?: Prisma.TransactionIsolationLevel
    }
  }


  /* Types for Logging */
  export type LogLevel = 'info' | 'query' | 'warn' | 'error'
  export type LogDefinition = {
    level: LogLevel
    emit: 'stdout' | 'event'
  }

  export type GetLogType<T extends LogLevel | LogDefinition> = T extends LogDefinition ? T['emit'] extends 'event' ? T['level'] : never : never
  export type GetEvents<T extends any> = T extends Array<LogLevel | LogDefinition> ?
    GetLogType<T[0]> | GetLogType<T[1]> | GetLogType<T[2]> | GetLogType<T[3]>
    : never

  export type QueryEvent = {
    timestamp: Date
    query: string
    params: string
    duration: number
    target: string
  }

  export type LogEvent = {
    timestamp: Date
    message: string
    target: string
  }
  /* End Types for Logging */


  export type PrismaAction =
    | 'findUnique'
    | 'findUniqueOrThrow'
    | 'findMany'
    | 'findFirst'
    | 'findFirstOrThrow'
    | 'create'
    | 'createMany'
    | 'createManyAndReturn'
    | 'update'
    | 'updateMany'
    | 'upsert'
    | 'delete'
    | 'deleteMany'
    | 'executeRaw'
    | 'queryRaw'
    | 'aggregate'
    | 'count'
    | 'runCommandRaw'
    | 'findRaw'
    | 'groupBy'

  /**
   * These options are being passed into the middleware as "params"
   */
  export type MiddlewareParams = {
    model?: ModelName
    action: PrismaAction
    args: any
    dataPath: string[]
    runInTransaction: boolean
  }

  /**
   * The `T` type makes sure, that the `return proceed` is not forgotten in the middleware implementation
   */
  export type Middleware<T = any> = (
    params: MiddlewareParams,
    next: (params: MiddlewareParams) => $Utils.JsPromise<T>,
  ) => $Utils.JsPromise<T>

  // tested in getLogLevel.test.ts
  export function getLogLevel(log: Array<LogLevel | LogDefinition>): LogLevel | undefined;

  /**
   * `PrismaClient` proxy available in interactive transactions.
   */
  export type TransactionClient = Omit<Prisma.DefaultPrismaClient, runtime.ITXClientDenyList>

  export type Datasource = {
    url?: string
  }

  /**
   * Count Types
   */



  /**
   * Models
   */

  /**
   * Model ProtectedIdentifier
   */

  export type AggregateProtectedIdentifier = {
    _count: ProtectedIdentifierCountAggregateOutputType | null
    _min: ProtectedIdentifierMinAggregateOutputType | null
    _max: ProtectedIdentifierMaxAggregateOutputType | null
  }

  export type ProtectedIdentifierMinAggregateOutputType = {
    token: string | null
    subjectId: string | null
    country: string | null
    idType: string | null
    purpose: string | null
    ciphertext: string | null
    iv: string | null
    authTag: string | null
    wrappedDek: string | null
    keyId: string | null
    blindIndex: string | null
    createdAt: Date | null
    rotatedAt: Date | null
    destroyedAt: Date | null
  }

  export type ProtectedIdentifierMaxAggregateOutputType = {
    token: string | null
    subjectId: string | null
    country: string | null
    idType: string | null
    purpose: string | null
    ciphertext: string | null
    iv: string | null
    authTag: string | null
    wrappedDek: string | null
    keyId: string | null
    blindIndex: string | null
    createdAt: Date | null
    rotatedAt: Date | null
    destroyedAt: Date | null
  }

  export type ProtectedIdentifierCountAggregateOutputType = {
    token: number
    subjectId: number
    country: number
    idType: number
    purpose: number
    ciphertext: number
    iv: number
    authTag: number
    wrappedDek: number
    keyId: number
    blindIndex: number
    createdAt: number
    rotatedAt: number
    destroyedAt: number
    _all: number
  }


  export type ProtectedIdentifierMinAggregateInputType = {
    token?: true
    subjectId?: true
    country?: true
    idType?: true
    purpose?: true
    ciphertext?: true
    iv?: true
    authTag?: true
    wrappedDek?: true
    keyId?: true
    blindIndex?: true
    createdAt?: true
    rotatedAt?: true
    destroyedAt?: true
  }

  export type ProtectedIdentifierMaxAggregateInputType = {
    token?: true
    subjectId?: true
    country?: true
    idType?: true
    purpose?: true
    ciphertext?: true
    iv?: true
    authTag?: true
    wrappedDek?: true
    keyId?: true
    blindIndex?: true
    createdAt?: true
    rotatedAt?: true
    destroyedAt?: true
  }

  export type ProtectedIdentifierCountAggregateInputType = {
    token?: true
    subjectId?: true
    country?: true
    idType?: true
    purpose?: true
    ciphertext?: true
    iv?: true
    authTag?: true
    wrappedDek?: true
    keyId?: true
    blindIndex?: true
    createdAt?: true
    rotatedAt?: true
    destroyedAt?: true
    _all?: true
  }

  export type ProtectedIdentifierAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which ProtectedIdentifier to aggregate.
     */
    where?: ProtectedIdentifierWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of ProtectedIdentifiers to fetch.
     */
    orderBy?: ProtectedIdentifierOrderByWithRelationInput | ProtectedIdentifierOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: ProtectedIdentifierWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` ProtectedIdentifiers from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` ProtectedIdentifiers.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned ProtectedIdentifiers
    **/
    _count?: true | ProtectedIdentifierCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: ProtectedIdentifierMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: ProtectedIdentifierMaxAggregateInputType
  }

  export type GetProtectedIdentifierAggregateType<T extends ProtectedIdentifierAggregateArgs> = {
        [P in keyof T & keyof AggregateProtectedIdentifier]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateProtectedIdentifier[P]>
      : GetScalarType<T[P], AggregateProtectedIdentifier[P]>
  }




  export type ProtectedIdentifierGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: ProtectedIdentifierWhereInput
    orderBy?: ProtectedIdentifierOrderByWithAggregationInput | ProtectedIdentifierOrderByWithAggregationInput[]
    by: ProtectedIdentifierScalarFieldEnum[] | ProtectedIdentifierScalarFieldEnum
    having?: ProtectedIdentifierScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: ProtectedIdentifierCountAggregateInputType | true
    _min?: ProtectedIdentifierMinAggregateInputType
    _max?: ProtectedIdentifierMaxAggregateInputType
  }

  export type ProtectedIdentifierGroupByOutputType = {
    token: string
    subjectId: string
    country: string
    idType: string
    purpose: string
    ciphertext: string
    iv: string
    authTag: string
    wrappedDek: string
    keyId: string
    blindIndex: string
    createdAt: Date
    rotatedAt: Date | null
    destroyedAt: Date | null
    _count: ProtectedIdentifierCountAggregateOutputType | null
    _min: ProtectedIdentifierMinAggregateOutputType | null
    _max: ProtectedIdentifierMaxAggregateOutputType | null
  }

  type GetProtectedIdentifierGroupByPayload<T extends ProtectedIdentifierGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<ProtectedIdentifierGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof ProtectedIdentifierGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], ProtectedIdentifierGroupByOutputType[P]>
            : GetScalarType<T[P], ProtectedIdentifierGroupByOutputType[P]>
        }
      >
    >


  export type ProtectedIdentifierSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    token?: boolean
    subjectId?: boolean
    country?: boolean
    idType?: boolean
    purpose?: boolean
    ciphertext?: boolean
    iv?: boolean
    authTag?: boolean
    wrappedDek?: boolean
    keyId?: boolean
    blindIndex?: boolean
    createdAt?: boolean
    rotatedAt?: boolean
    destroyedAt?: boolean
  }, ExtArgs["result"]["protectedIdentifier"]>

  export type ProtectedIdentifierSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    token?: boolean
    subjectId?: boolean
    country?: boolean
    idType?: boolean
    purpose?: boolean
    ciphertext?: boolean
    iv?: boolean
    authTag?: boolean
    wrappedDek?: boolean
    keyId?: boolean
    blindIndex?: boolean
    createdAt?: boolean
    rotatedAt?: boolean
    destroyedAt?: boolean
  }, ExtArgs["result"]["protectedIdentifier"]>

  export type ProtectedIdentifierSelectScalar = {
    token?: boolean
    subjectId?: boolean
    country?: boolean
    idType?: boolean
    purpose?: boolean
    ciphertext?: boolean
    iv?: boolean
    authTag?: boolean
    wrappedDek?: boolean
    keyId?: boolean
    blindIndex?: boolean
    createdAt?: boolean
    rotatedAt?: boolean
    destroyedAt?: boolean
  }


  export type $ProtectedIdentifierPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "ProtectedIdentifier"
    objects: {}
    scalars: $Extensions.GetPayloadResult<{
      token: string
      subjectId: string
      country: string
      idType: string
      purpose: string
      ciphertext: string
      iv: string
      authTag: string
      wrappedDek: string
      keyId: string
      /**
       * HMAC-SHA256 with a dedicated key: enables duplicate detection WITHOUT decrypting.
       */
      blindIndex: string
      createdAt: Date
      rotatedAt: Date | null
      destroyedAt: Date | null
    }, ExtArgs["result"]["protectedIdentifier"]>
    composites: {}
  }

  type ProtectedIdentifierGetPayload<S extends boolean | null | undefined | ProtectedIdentifierDefaultArgs> = $Result.GetResult<Prisma.$ProtectedIdentifierPayload, S>

  type ProtectedIdentifierCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = 
    Omit<ProtectedIdentifierFindManyArgs, 'select' | 'include' | 'distinct'> & {
      select?: ProtectedIdentifierCountAggregateInputType | true
    }

  export interface ProtectedIdentifierDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['ProtectedIdentifier'], meta: { name: 'ProtectedIdentifier' } }
    /**
     * Find zero or one ProtectedIdentifier that matches the filter.
     * @param {ProtectedIdentifierFindUniqueArgs} args - Arguments to find a ProtectedIdentifier
     * @example
     * // Get one ProtectedIdentifier
     * const protectedIdentifier = await prisma.protectedIdentifier.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends ProtectedIdentifierFindUniqueArgs>(args: SelectSubset<T, ProtectedIdentifierFindUniqueArgs<ExtArgs>>): Prisma__ProtectedIdentifierClient<$Result.GetResult<Prisma.$ProtectedIdentifierPayload<ExtArgs>, T, "findUnique"> | null, null, ExtArgs>

    /**
     * Find one ProtectedIdentifier that matches the filter or throw an error with `error.code='P2025'` 
     * if no matches were found.
     * @param {ProtectedIdentifierFindUniqueOrThrowArgs} args - Arguments to find a ProtectedIdentifier
     * @example
     * // Get one ProtectedIdentifier
     * const protectedIdentifier = await prisma.protectedIdentifier.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends ProtectedIdentifierFindUniqueOrThrowArgs>(args: SelectSubset<T, ProtectedIdentifierFindUniqueOrThrowArgs<ExtArgs>>): Prisma__ProtectedIdentifierClient<$Result.GetResult<Prisma.$ProtectedIdentifierPayload<ExtArgs>, T, "findUniqueOrThrow">, never, ExtArgs>

    /**
     * Find the first ProtectedIdentifier that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ProtectedIdentifierFindFirstArgs} args - Arguments to find a ProtectedIdentifier
     * @example
     * // Get one ProtectedIdentifier
     * const protectedIdentifier = await prisma.protectedIdentifier.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends ProtectedIdentifierFindFirstArgs>(args?: SelectSubset<T, ProtectedIdentifierFindFirstArgs<ExtArgs>>): Prisma__ProtectedIdentifierClient<$Result.GetResult<Prisma.$ProtectedIdentifierPayload<ExtArgs>, T, "findFirst"> | null, null, ExtArgs>

    /**
     * Find the first ProtectedIdentifier that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ProtectedIdentifierFindFirstOrThrowArgs} args - Arguments to find a ProtectedIdentifier
     * @example
     * // Get one ProtectedIdentifier
     * const protectedIdentifier = await prisma.protectedIdentifier.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends ProtectedIdentifierFindFirstOrThrowArgs>(args?: SelectSubset<T, ProtectedIdentifierFindFirstOrThrowArgs<ExtArgs>>): Prisma__ProtectedIdentifierClient<$Result.GetResult<Prisma.$ProtectedIdentifierPayload<ExtArgs>, T, "findFirstOrThrow">, never, ExtArgs>

    /**
     * Find zero or more ProtectedIdentifiers that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ProtectedIdentifierFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all ProtectedIdentifiers
     * const protectedIdentifiers = await prisma.protectedIdentifier.findMany()
     * 
     * // Get first 10 ProtectedIdentifiers
     * const protectedIdentifiers = await prisma.protectedIdentifier.findMany({ take: 10 })
     * 
     * // Only select the `token`
     * const protectedIdentifierWithTokenOnly = await prisma.protectedIdentifier.findMany({ select: { token: true } })
     * 
     */
    findMany<T extends ProtectedIdentifierFindManyArgs>(args?: SelectSubset<T, ProtectedIdentifierFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ProtectedIdentifierPayload<ExtArgs>, T, "findMany">>

    /**
     * Create a ProtectedIdentifier.
     * @param {ProtectedIdentifierCreateArgs} args - Arguments to create a ProtectedIdentifier.
     * @example
     * // Create one ProtectedIdentifier
     * const ProtectedIdentifier = await prisma.protectedIdentifier.create({
     *   data: {
     *     // ... data to create a ProtectedIdentifier
     *   }
     * })
     * 
     */
    create<T extends ProtectedIdentifierCreateArgs>(args: SelectSubset<T, ProtectedIdentifierCreateArgs<ExtArgs>>): Prisma__ProtectedIdentifierClient<$Result.GetResult<Prisma.$ProtectedIdentifierPayload<ExtArgs>, T, "create">, never, ExtArgs>

    /**
     * Create many ProtectedIdentifiers.
     * @param {ProtectedIdentifierCreateManyArgs} args - Arguments to create many ProtectedIdentifiers.
     * @example
     * // Create many ProtectedIdentifiers
     * const protectedIdentifier = await prisma.protectedIdentifier.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends ProtectedIdentifierCreateManyArgs>(args?: SelectSubset<T, ProtectedIdentifierCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many ProtectedIdentifiers and returns the data saved in the database.
     * @param {ProtectedIdentifierCreateManyAndReturnArgs} args - Arguments to create many ProtectedIdentifiers.
     * @example
     * // Create many ProtectedIdentifiers
     * const protectedIdentifier = await prisma.protectedIdentifier.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many ProtectedIdentifiers and only return the `token`
     * const protectedIdentifierWithTokenOnly = await prisma.protectedIdentifier.createManyAndReturn({ 
     *   select: { token: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends ProtectedIdentifierCreateManyAndReturnArgs>(args?: SelectSubset<T, ProtectedIdentifierCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ProtectedIdentifierPayload<ExtArgs>, T, "createManyAndReturn">>

    /**
     * Delete a ProtectedIdentifier.
     * @param {ProtectedIdentifierDeleteArgs} args - Arguments to delete one ProtectedIdentifier.
     * @example
     * // Delete one ProtectedIdentifier
     * const ProtectedIdentifier = await prisma.protectedIdentifier.delete({
     *   where: {
     *     // ... filter to delete one ProtectedIdentifier
     *   }
     * })
     * 
     */
    delete<T extends ProtectedIdentifierDeleteArgs>(args: SelectSubset<T, ProtectedIdentifierDeleteArgs<ExtArgs>>): Prisma__ProtectedIdentifierClient<$Result.GetResult<Prisma.$ProtectedIdentifierPayload<ExtArgs>, T, "delete">, never, ExtArgs>

    /**
     * Update one ProtectedIdentifier.
     * @param {ProtectedIdentifierUpdateArgs} args - Arguments to update one ProtectedIdentifier.
     * @example
     * // Update one ProtectedIdentifier
     * const protectedIdentifier = await prisma.protectedIdentifier.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends ProtectedIdentifierUpdateArgs>(args: SelectSubset<T, ProtectedIdentifierUpdateArgs<ExtArgs>>): Prisma__ProtectedIdentifierClient<$Result.GetResult<Prisma.$ProtectedIdentifierPayload<ExtArgs>, T, "update">, never, ExtArgs>

    /**
     * Delete zero or more ProtectedIdentifiers.
     * @param {ProtectedIdentifierDeleteManyArgs} args - Arguments to filter ProtectedIdentifiers to delete.
     * @example
     * // Delete a few ProtectedIdentifiers
     * const { count } = await prisma.protectedIdentifier.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends ProtectedIdentifierDeleteManyArgs>(args?: SelectSubset<T, ProtectedIdentifierDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more ProtectedIdentifiers.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ProtectedIdentifierUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many ProtectedIdentifiers
     * const protectedIdentifier = await prisma.protectedIdentifier.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends ProtectedIdentifierUpdateManyArgs>(args: SelectSubset<T, ProtectedIdentifierUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create or update one ProtectedIdentifier.
     * @param {ProtectedIdentifierUpsertArgs} args - Arguments to update or create a ProtectedIdentifier.
     * @example
     * // Update or create a ProtectedIdentifier
     * const protectedIdentifier = await prisma.protectedIdentifier.upsert({
     *   create: {
     *     // ... data to create a ProtectedIdentifier
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the ProtectedIdentifier we want to update
     *   }
     * })
     */
    upsert<T extends ProtectedIdentifierUpsertArgs>(args: SelectSubset<T, ProtectedIdentifierUpsertArgs<ExtArgs>>): Prisma__ProtectedIdentifierClient<$Result.GetResult<Prisma.$ProtectedIdentifierPayload<ExtArgs>, T, "upsert">, never, ExtArgs>


    /**
     * Count the number of ProtectedIdentifiers.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ProtectedIdentifierCountArgs} args - Arguments to filter ProtectedIdentifiers to count.
     * @example
     * // Count the number of ProtectedIdentifiers
     * const count = await prisma.protectedIdentifier.count({
     *   where: {
     *     // ... the filter for the ProtectedIdentifiers we want to count
     *   }
     * })
    **/
    count<T extends ProtectedIdentifierCountArgs>(
      args?: Subset<T, ProtectedIdentifierCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], ProtectedIdentifierCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a ProtectedIdentifier.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ProtectedIdentifierAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends ProtectedIdentifierAggregateArgs>(args: Subset<T, ProtectedIdentifierAggregateArgs>): Prisma.PrismaPromise<GetProtectedIdentifierAggregateType<T>>

    /**
     * Group by ProtectedIdentifier.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ProtectedIdentifierGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends ProtectedIdentifierGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: ProtectedIdentifierGroupByArgs['orderBy'] }
        : { orderBy?: ProtectedIdentifierGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, ProtectedIdentifierGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetProtectedIdentifierGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the ProtectedIdentifier model
   */
  readonly fields: ProtectedIdentifierFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for ProtectedIdentifier.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__ProtectedIdentifierClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the ProtectedIdentifier model
   */ 
  interface ProtectedIdentifierFieldRefs {
    readonly token: FieldRef<"ProtectedIdentifier", 'String'>
    readonly subjectId: FieldRef<"ProtectedIdentifier", 'String'>
    readonly country: FieldRef<"ProtectedIdentifier", 'String'>
    readonly idType: FieldRef<"ProtectedIdentifier", 'String'>
    readonly purpose: FieldRef<"ProtectedIdentifier", 'String'>
    readonly ciphertext: FieldRef<"ProtectedIdentifier", 'String'>
    readonly iv: FieldRef<"ProtectedIdentifier", 'String'>
    readonly authTag: FieldRef<"ProtectedIdentifier", 'String'>
    readonly wrappedDek: FieldRef<"ProtectedIdentifier", 'String'>
    readonly keyId: FieldRef<"ProtectedIdentifier", 'String'>
    readonly blindIndex: FieldRef<"ProtectedIdentifier", 'String'>
    readonly createdAt: FieldRef<"ProtectedIdentifier", 'DateTime'>
    readonly rotatedAt: FieldRef<"ProtectedIdentifier", 'DateTime'>
    readonly destroyedAt: FieldRef<"ProtectedIdentifier", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * ProtectedIdentifier findUnique
   */
  export type ProtectedIdentifierFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ProtectedIdentifier
     */
    select?: ProtectedIdentifierSelect<ExtArgs> | null
    /**
     * Filter, which ProtectedIdentifier to fetch.
     */
    where: ProtectedIdentifierWhereUniqueInput
  }

  /**
   * ProtectedIdentifier findUniqueOrThrow
   */
  export type ProtectedIdentifierFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ProtectedIdentifier
     */
    select?: ProtectedIdentifierSelect<ExtArgs> | null
    /**
     * Filter, which ProtectedIdentifier to fetch.
     */
    where: ProtectedIdentifierWhereUniqueInput
  }

  /**
   * ProtectedIdentifier findFirst
   */
  export type ProtectedIdentifierFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ProtectedIdentifier
     */
    select?: ProtectedIdentifierSelect<ExtArgs> | null
    /**
     * Filter, which ProtectedIdentifier to fetch.
     */
    where?: ProtectedIdentifierWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of ProtectedIdentifiers to fetch.
     */
    orderBy?: ProtectedIdentifierOrderByWithRelationInput | ProtectedIdentifierOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for ProtectedIdentifiers.
     */
    cursor?: ProtectedIdentifierWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` ProtectedIdentifiers from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` ProtectedIdentifiers.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of ProtectedIdentifiers.
     */
    distinct?: ProtectedIdentifierScalarFieldEnum | ProtectedIdentifierScalarFieldEnum[]
  }

  /**
   * ProtectedIdentifier findFirstOrThrow
   */
  export type ProtectedIdentifierFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ProtectedIdentifier
     */
    select?: ProtectedIdentifierSelect<ExtArgs> | null
    /**
     * Filter, which ProtectedIdentifier to fetch.
     */
    where?: ProtectedIdentifierWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of ProtectedIdentifiers to fetch.
     */
    orderBy?: ProtectedIdentifierOrderByWithRelationInput | ProtectedIdentifierOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for ProtectedIdentifiers.
     */
    cursor?: ProtectedIdentifierWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` ProtectedIdentifiers from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` ProtectedIdentifiers.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of ProtectedIdentifiers.
     */
    distinct?: ProtectedIdentifierScalarFieldEnum | ProtectedIdentifierScalarFieldEnum[]
  }

  /**
   * ProtectedIdentifier findMany
   */
  export type ProtectedIdentifierFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ProtectedIdentifier
     */
    select?: ProtectedIdentifierSelect<ExtArgs> | null
    /**
     * Filter, which ProtectedIdentifiers to fetch.
     */
    where?: ProtectedIdentifierWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of ProtectedIdentifiers to fetch.
     */
    orderBy?: ProtectedIdentifierOrderByWithRelationInput | ProtectedIdentifierOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing ProtectedIdentifiers.
     */
    cursor?: ProtectedIdentifierWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` ProtectedIdentifiers from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` ProtectedIdentifiers.
     */
    skip?: number
    distinct?: ProtectedIdentifierScalarFieldEnum | ProtectedIdentifierScalarFieldEnum[]
  }

  /**
   * ProtectedIdentifier create
   */
  export type ProtectedIdentifierCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ProtectedIdentifier
     */
    select?: ProtectedIdentifierSelect<ExtArgs> | null
    /**
     * The data needed to create a ProtectedIdentifier.
     */
    data: XOR<ProtectedIdentifierCreateInput, ProtectedIdentifierUncheckedCreateInput>
  }

  /**
   * ProtectedIdentifier createMany
   */
  export type ProtectedIdentifierCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many ProtectedIdentifiers.
     */
    data: ProtectedIdentifierCreateManyInput | ProtectedIdentifierCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * ProtectedIdentifier createManyAndReturn
   */
  export type ProtectedIdentifierCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ProtectedIdentifier
     */
    select?: ProtectedIdentifierSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * The data used to create many ProtectedIdentifiers.
     */
    data: ProtectedIdentifierCreateManyInput | ProtectedIdentifierCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * ProtectedIdentifier update
   */
  export type ProtectedIdentifierUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ProtectedIdentifier
     */
    select?: ProtectedIdentifierSelect<ExtArgs> | null
    /**
     * The data needed to update a ProtectedIdentifier.
     */
    data: XOR<ProtectedIdentifierUpdateInput, ProtectedIdentifierUncheckedUpdateInput>
    /**
     * Choose, which ProtectedIdentifier to update.
     */
    where: ProtectedIdentifierWhereUniqueInput
  }

  /**
   * ProtectedIdentifier updateMany
   */
  export type ProtectedIdentifierUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update ProtectedIdentifiers.
     */
    data: XOR<ProtectedIdentifierUpdateManyMutationInput, ProtectedIdentifierUncheckedUpdateManyInput>
    /**
     * Filter which ProtectedIdentifiers to update
     */
    where?: ProtectedIdentifierWhereInput
  }

  /**
   * ProtectedIdentifier upsert
   */
  export type ProtectedIdentifierUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ProtectedIdentifier
     */
    select?: ProtectedIdentifierSelect<ExtArgs> | null
    /**
     * The filter to search for the ProtectedIdentifier to update in case it exists.
     */
    where: ProtectedIdentifierWhereUniqueInput
    /**
     * In case the ProtectedIdentifier found by the `where` argument doesn't exist, create a new ProtectedIdentifier with this data.
     */
    create: XOR<ProtectedIdentifierCreateInput, ProtectedIdentifierUncheckedCreateInput>
    /**
     * In case the ProtectedIdentifier was found with the provided `where` argument, update it with this data.
     */
    update: XOR<ProtectedIdentifierUpdateInput, ProtectedIdentifierUncheckedUpdateInput>
  }

  /**
   * ProtectedIdentifier delete
   */
  export type ProtectedIdentifierDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ProtectedIdentifier
     */
    select?: ProtectedIdentifierSelect<ExtArgs> | null
    /**
     * Filter which ProtectedIdentifier to delete.
     */
    where: ProtectedIdentifierWhereUniqueInput
  }

  /**
   * ProtectedIdentifier deleteMany
   */
  export type ProtectedIdentifierDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which ProtectedIdentifiers to delete
     */
    where?: ProtectedIdentifierWhereInput
  }

  /**
   * ProtectedIdentifier without action
   */
  export type ProtectedIdentifierDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ProtectedIdentifier
     */
    select?: ProtectedIdentifierSelect<ExtArgs> | null
  }


  /**
   * Model VaultAccessEvent
   */

  export type AggregateVaultAccessEvent = {
    _count: VaultAccessEventCountAggregateOutputType | null
    _min: VaultAccessEventMinAggregateOutputType | null
    _max: VaultAccessEventMaxAggregateOutputType | null
  }

  export type VaultAccessEventMinAggregateOutputType = {
    id: string | null
    token: string | null
    actorId: string | null
    actorService: string | null
    action: string | null
    reason: string | null
    twoPersonRequestId: string | null
    result: string | null
    createdAt: Date | null
  }

  export type VaultAccessEventMaxAggregateOutputType = {
    id: string | null
    token: string | null
    actorId: string | null
    actorService: string | null
    action: string | null
    reason: string | null
    twoPersonRequestId: string | null
    result: string | null
    createdAt: Date | null
  }

  export type VaultAccessEventCountAggregateOutputType = {
    id: number
    token: number
    actorId: number
    actorService: number
    action: number
    reason: number
    twoPersonRequestId: number
    result: number
    createdAt: number
    _all: number
  }


  export type VaultAccessEventMinAggregateInputType = {
    id?: true
    token?: true
    actorId?: true
    actorService?: true
    action?: true
    reason?: true
    twoPersonRequestId?: true
    result?: true
    createdAt?: true
  }

  export type VaultAccessEventMaxAggregateInputType = {
    id?: true
    token?: true
    actorId?: true
    actorService?: true
    action?: true
    reason?: true
    twoPersonRequestId?: true
    result?: true
    createdAt?: true
  }

  export type VaultAccessEventCountAggregateInputType = {
    id?: true
    token?: true
    actorId?: true
    actorService?: true
    action?: true
    reason?: true
    twoPersonRequestId?: true
    result?: true
    createdAt?: true
    _all?: true
  }

  export type VaultAccessEventAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which VaultAccessEvent to aggregate.
     */
    where?: VaultAccessEventWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of VaultAccessEvents to fetch.
     */
    orderBy?: VaultAccessEventOrderByWithRelationInput | VaultAccessEventOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: VaultAccessEventWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` VaultAccessEvents from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` VaultAccessEvents.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned VaultAccessEvents
    **/
    _count?: true | VaultAccessEventCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: VaultAccessEventMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: VaultAccessEventMaxAggregateInputType
  }

  export type GetVaultAccessEventAggregateType<T extends VaultAccessEventAggregateArgs> = {
        [P in keyof T & keyof AggregateVaultAccessEvent]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateVaultAccessEvent[P]>
      : GetScalarType<T[P], AggregateVaultAccessEvent[P]>
  }




  export type VaultAccessEventGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: VaultAccessEventWhereInput
    orderBy?: VaultAccessEventOrderByWithAggregationInput | VaultAccessEventOrderByWithAggregationInput[]
    by: VaultAccessEventScalarFieldEnum[] | VaultAccessEventScalarFieldEnum
    having?: VaultAccessEventScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: VaultAccessEventCountAggregateInputType | true
    _min?: VaultAccessEventMinAggregateInputType
    _max?: VaultAccessEventMaxAggregateInputType
  }

  export type VaultAccessEventGroupByOutputType = {
    id: string
    token: string
    actorId: string
    actorService: string
    action: string
    reason: string | null
    twoPersonRequestId: string | null
    result: string
    createdAt: Date
    _count: VaultAccessEventCountAggregateOutputType | null
    _min: VaultAccessEventMinAggregateOutputType | null
    _max: VaultAccessEventMaxAggregateOutputType | null
  }

  type GetVaultAccessEventGroupByPayload<T extends VaultAccessEventGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<VaultAccessEventGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof VaultAccessEventGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], VaultAccessEventGroupByOutputType[P]>
            : GetScalarType<T[P], VaultAccessEventGroupByOutputType[P]>
        }
      >
    >


  export type VaultAccessEventSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    token?: boolean
    actorId?: boolean
    actorService?: boolean
    action?: boolean
    reason?: boolean
    twoPersonRequestId?: boolean
    result?: boolean
    createdAt?: boolean
  }, ExtArgs["result"]["vaultAccessEvent"]>

  export type VaultAccessEventSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    token?: boolean
    actorId?: boolean
    actorService?: boolean
    action?: boolean
    reason?: boolean
    twoPersonRequestId?: boolean
    result?: boolean
    createdAt?: boolean
  }, ExtArgs["result"]["vaultAccessEvent"]>

  export type VaultAccessEventSelectScalar = {
    id?: boolean
    token?: boolean
    actorId?: boolean
    actorService?: boolean
    action?: boolean
    reason?: boolean
    twoPersonRequestId?: boolean
    result?: boolean
    createdAt?: boolean
  }


  export type $VaultAccessEventPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "VaultAccessEvent"
    objects: {}
    scalars: $Extensions.GetPayloadResult<{
      id: string
      token: string
      actorId: string
      actorService: string
      action: string
      reason: string | null
      twoPersonRequestId: string | null
      result: string
      createdAt: Date
    }, ExtArgs["result"]["vaultAccessEvent"]>
    composites: {}
  }

  type VaultAccessEventGetPayload<S extends boolean | null | undefined | VaultAccessEventDefaultArgs> = $Result.GetResult<Prisma.$VaultAccessEventPayload, S>

  type VaultAccessEventCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = 
    Omit<VaultAccessEventFindManyArgs, 'select' | 'include' | 'distinct'> & {
      select?: VaultAccessEventCountAggregateInputType | true
    }

  export interface VaultAccessEventDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['VaultAccessEvent'], meta: { name: 'VaultAccessEvent' } }
    /**
     * Find zero or one VaultAccessEvent that matches the filter.
     * @param {VaultAccessEventFindUniqueArgs} args - Arguments to find a VaultAccessEvent
     * @example
     * // Get one VaultAccessEvent
     * const vaultAccessEvent = await prisma.vaultAccessEvent.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends VaultAccessEventFindUniqueArgs>(args: SelectSubset<T, VaultAccessEventFindUniqueArgs<ExtArgs>>): Prisma__VaultAccessEventClient<$Result.GetResult<Prisma.$VaultAccessEventPayload<ExtArgs>, T, "findUnique"> | null, null, ExtArgs>

    /**
     * Find one VaultAccessEvent that matches the filter or throw an error with `error.code='P2025'` 
     * if no matches were found.
     * @param {VaultAccessEventFindUniqueOrThrowArgs} args - Arguments to find a VaultAccessEvent
     * @example
     * // Get one VaultAccessEvent
     * const vaultAccessEvent = await prisma.vaultAccessEvent.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends VaultAccessEventFindUniqueOrThrowArgs>(args: SelectSubset<T, VaultAccessEventFindUniqueOrThrowArgs<ExtArgs>>): Prisma__VaultAccessEventClient<$Result.GetResult<Prisma.$VaultAccessEventPayload<ExtArgs>, T, "findUniqueOrThrow">, never, ExtArgs>

    /**
     * Find the first VaultAccessEvent that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {VaultAccessEventFindFirstArgs} args - Arguments to find a VaultAccessEvent
     * @example
     * // Get one VaultAccessEvent
     * const vaultAccessEvent = await prisma.vaultAccessEvent.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends VaultAccessEventFindFirstArgs>(args?: SelectSubset<T, VaultAccessEventFindFirstArgs<ExtArgs>>): Prisma__VaultAccessEventClient<$Result.GetResult<Prisma.$VaultAccessEventPayload<ExtArgs>, T, "findFirst"> | null, null, ExtArgs>

    /**
     * Find the first VaultAccessEvent that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {VaultAccessEventFindFirstOrThrowArgs} args - Arguments to find a VaultAccessEvent
     * @example
     * // Get one VaultAccessEvent
     * const vaultAccessEvent = await prisma.vaultAccessEvent.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends VaultAccessEventFindFirstOrThrowArgs>(args?: SelectSubset<T, VaultAccessEventFindFirstOrThrowArgs<ExtArgs>>): Prisma__VaultAccessEventClient<$Result.GetResult<Prisma.$VaultAccessEventPayload<ExtArgs>, T, "findFirstOrThrow">, never, ExtArgs>

    /**
     * Find zero or more VaultAccessEvents that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {VaultAccessEventFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all VaultAccessEvents
     * const vaultAccessEvents = await prisma.vaultAccessEvent.findMany()
     * 
     * // Get first 10 VaultAccessEvents
     * const vaultAccessEvents = await prisma.vaultAccessEvent.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const vaultAccessEventWithIdOnly = await prisma.vaultAccessEvent.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends VaultAccessEventFindManyArgs>(args?: SelectSubset<T, VaultAccessEventFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$VaultAccessEventPayload<ExtArgs>, T, "findMany">>

    /**
     * Create a VaultAccessEvent.
     * @param {VaultAccessEventCreateArgs} args - Arguments to create a VaultAccessEvent.
     * @example
     * // Create one VaultAccessEvent
     * const VaultAccessEvent = await prisma.vaultAccessEvent.create({
     *   data: {
     *     // ... data to create a VaultAccessEvent
     *   }
     * })
     * 
     */
    create<T extends VaultAccessEventCreateArgs>(args: SelectSubset<T, VaultAccessEventCreateArgs<ExtArgs>>): Prisma__VaultAccessEventClient<$Result.GetResult<Prisma.$VaultAccessEventPayload<ExtArgs>, T, "create">, never, ExtArgs>

    /**
     * Create many VaultAccessEvents.
     * @param {VaultAccessEventCreateManyArgs} args - Arguments to create many VaultAccessEvents.
     * @example
     * // Create many VaultAccessEvents
     * const vaultAccessEvent = await prisma.vaultAccessEvent.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends VaultAccessEventCreateManyArgs>(args?: SelectSubset<T, VaultAccessEventCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many VaultAccessEvents and returns the data saved in the database.
     * @param {VaultAccessEventCreateManyAndReturnArgs} args - Arguments to create many VaultAccessEvents.
     * @example
     * // Create many VaultAccessEvents
     * const vaultAccessEvent = await prisma.vaultAccessEvent.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many VaultAccessEvents and only return the `id`
     * const vaultAccessEventWithIdOnly = await prisma.vaultAccessEvent.createManyAndReturn({ 
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends VaultAccessEventCreateManyAndReturnArgs>(args?: SelectSubset<T, VaultAccessEventCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$VaultAccessEventPayload<ExtArgs>, T, "createManyAndReturn">>

    /**
     * Delete a VaultAccessEvent.
     * @param {VaultAccessEventDeleteArgs} args - Arguments to delete one VaultAccessEvent.
     * @example
     * // Delete one VaultAccessEvent
     * const VaultAccessEvent = await prisma.vaultAccessEvent.delete({
     *   where: {
     *     // ... filter to delete one VaultAccessEvent
     *   }
     * })
     * 
     */
    delete<T extends VaultAccessEventDeleteArgs>(args: SelectSubset<T, VaultAccessEventDeleteArgs<ExtArgs>>): Prisma__VaultAccessEventClient<$Result.GetResult<Prisma.$VaultAccessEventPayload<ExtArgs>, T, "delete">, never, ExtArgs>

    /**
     * Update one VaultAccessEvent.
     * @param {VaultAccessEventUpdateArgs} args - Arguments to update one VaultAccessEvent.
     * @example
     * // Update one VaultAccessEvent
     * const vaultAccessEvent = await prisma.vaultAccessEvent.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends VaultAccessEventUpdateArgs>(args: SelectSubset<T, VaultAccessEventUpdateArgs<ExtArgs>>): Prisma__VaultAccessEventClient<$Result.GetResult<Prisma.$VaultAccessEventPayload<ExtArgs>, T, "update">, never, ExtArgs>

    /**
     * Delete zero or more VaultAccessEvents.
     * @param {VaultAccessEventDeleteManyArgs} args - Arguments to filter VaultAccessEvents to delete.
     * @example
     * // Delete a few VaultAccessEvents
     * const { count } = await prisma.vaultAccessEvent.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends VaultAccessEventDeleteManyArgs>(args?: SelectSubset<T, VaultAccessEventDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more VaultAccessEvents.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {VaultAccessEventUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many VaultAccessEvents
     * const vaultAccessEvent = await prisma.vaultAccessEvent.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends VaultAccessEventUpdateManyArgs>(args: SelectSubset<T, VaultAccessEventUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create or update one VaultAccessEvent.
     * @param {VaultAccessEventUpsertArgs} args - Arguments to update or create a VaultAccessEvent.
     * @example
     * // Update or create a VaultAccessEvent
     * const vaultAccessEvent = await prisma.vaultAccessEvent.upsert({
     *   create: {
     *     // ... data to create a VaultAccessEvent
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the VaultAccessEvent we want to update
     *   }
     * })
     */
    upsert<T extends VaultAccessEventUpsertArgs>(args: SelectSubset<T, VaultAccessEventUpsertArgs<ExtArgs>>): Prisma__VaultAccessEventClient<$Result.GetResult<Prisma.$VaultAccessEventPayload<ExtArgs>, T, "upsert">, never, ExtArgs>


    /**
     * Count the number of VaultAccessEvents.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {VaultAccessEventCountArgs} args - Arguments to filter VaultAccessEvents to count.
     * @example
     * // Count the number of VaultAccessEvents
     * const count = await prisma.vaultAccessEvent.count({
     *   where: {
     *     // ... the filter for the VaultAccessEvents we want to count
     *   }
     * })
    **/
    count<T extends VaultAccessEventCountArgs>(
      args?: Subset<T, VaultAccessEventCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], VaultAccessEventCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a VaultAccessEvent.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {VaultAccessEventAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends VaultAccessEventAggregateArgs>(args: Subset<T, VaultAccessEventAggregateArgs>): Prisma.PrismaPromise<GetVaultAccessEventAggregateType<T>>

    /**
     * Group by VaultAccessEvent.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {VaultAccessEventGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends VaultAccessEventGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: VaultAccessEventGroupByArgs['orderBy'] }
        : { orderBy?: VaultAccessEventGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, VaultAccessEventGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetVaultAccessEventGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the VaultAccessEvent model
   */
  readonly fields: VaultAccessEventFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for VaultAccessEvent.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__VaultAccessEventClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the VaultAccessEvent model
   */ 
  interface VaultAccessEventFieldRefs {
    readonly id: FieldRef<"VaultAccessEvent", 'String'>
    readonly token: FieldRef<"VaultAccessEvent", 'String'>
    readonly actorId: FieldRef<"VaultAccessEvent", 'String'>
    readonly actorService: FieldRef<"VaultAccessEvent", 'String'>
    readonly action: FieldRef<"VaultAccessEvent", 'String'>
    readonly reason: FieldRef<"VaultAccessEvent", 'String'>
    readonly twoPersonRequestId: FieldRef<"VaultAccessEvent", 'String'>
    readonly result: FieldRef<"VaultAccessEvent", 'String'>
    readonly createdAt: FieldRef<"VaultAccessEvent", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * VaultAccessEvent findUnique
   */
  export type VaultAccessEventFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the VaultAccessEvent
     */
    select?: VaultAccessEventSelect<ExtArgs> | null
    /**
     * Filter, which VaultAccessEvent to fetch.
     */
    where: VaultAccessEventWhereUniqueInput
  }

  /**
   * VaultAccessEvent findUniqueOrThrow
   */
  export type VaultAccessEventFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the VaultAccessEvent
     */
    select?: VaultAccessEventSelect<ExtArgs> | null
    /**
     * Filter, which VaultAccessEvent to fetch.
     */
    where: VaultAccessEventWhereUniqueInput
  }

  /**
   * VaultAccessEvent findFirst
   */
  export type VaultAccessEventFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the VaultAccessEvent
     */
    select?: VaultAccessEventSelect<ExtArgs> | null
    /**
     * Filter, which VaultAccessEvent to fetch.
     */
    where?: VaultAccessEventWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of VaultAccessEvents to fetch.
     */
    orderBy?: VaultAccessEventOrderByWithRelationInput | VaultAccessEventOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for VaultAccessEvents.
     */
    cursor?: VaultAccessEventWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` VaultAccessEvents from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` VaultAccessEvents.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of VaultAccessEvents.
     */
    distinct?: VaultAccessEventScalarFieldEnum | VaultAccessEventScalarFieldEnum[]
  }

  /**
   * VaultAccessEvent findFirstOrThrow
   */
  export type VaultAccessEventFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the VaultAccessEvent
     */
    select?: VaultAccessEventSelect<ExtArgs> | null
    /**
     * Filter, which VaultAccessEvent to fetch.
     */
    where?: VaultAccessEventWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of VaultAccessEvents to fetch.
     */
    orderBy?: VaultAccessEventOrderByWithRelationInput | VaultAccessEventOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for VaultAccessEvents.
     */
    cursor?: VaultAccessEventWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` VaultAccessEvents from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` VaultAccessEvents.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of VaultAccessEvents.
     */
    distinct?: VaultAccessEventScalarFieldEnum | VaultAccessEventScalarFieldEnum[]
  }

  /**
   * VaultAccessEvent findMany
   */
  export type VaultAccessEventFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the VaultAccessEvent
     */
    select?: VaultAccessEventSelect<ExtArgs> | null
    /**
     * Filter, which VaultAccessEvents to fetch.
     */
    where?: VaultAccessEventWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of VaultAccessEvents to fetch.
     */
    orderBy?: VaultAccessEventOrderByWithRelationInput | VaultAccessEventOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing VaultAccessEvents.
     */
    cursor?: VaultAccessEventWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` VaultAccessEvents from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` VaultAccessEvents.
     */
    skip?: number
    distinct?: VaultAccessEventScalarFieldEnum | VaultAccessEventScalarFieldEnum[]
  }

  /**
   * VaultAccessEvent create
   */
  export type VaultAccessEventCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the VaultAccessEvent
     */
    select?: VaultAccessEventSelect<ExtArgs> | null
    /**
     * The data needed to create a VaultAccessEvent.
     */
    data: XOR<VaultAccessEventCreateInput, VaultAccessEventUncheckedCreateInput>
  }

  /**
   * VaultAccessEvent createMany
   */
  export type VaultAccessEventCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many VaultAccessEvents.
     */
    data: VaultAccessEventCreateManyInput | VaultAccessEventCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * VaultAccessEvent createManyAndReturn
   */
  export type VaultAccessEventCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the VaultAccessEvent
     */
    select?: VaultAccessEventSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * The data used to create many VaultAccessEvents.
     */
    data: VaultAccessEventCreateManyInput | VaultAccessEventCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * VaultAccessEvent update
   */
  export type VaultAccessEventUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the VaultAccessEvent
     */
    select?: VaultAccessEventSelect<ExtArgs> | null
    /**
     * The data needed to update a VaultAccessEvent.
     */
    data: XOR<VaultAccessEventUpdateInput, VaultAccessEventUncheckedUpdateInput>
    /**
     * Choose, which VaultAccessEvent to update.
     */
    where: VaultAccessEventWhereUniqueInput
  }

  /**
   * VaultAccessEvent updateMany
   */
  export type VaultAccessEventUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update VaultAccessEvents.
     */
    data: XOR<VaultAccessEventUpdateManyMutationInput, VaultAccessEventUncheckedUpdateManyInput>
    /**
     * Filter which VaultAccessEvents to update
     */
    where?: VaultAccessEventWhereInput
  }

  /**
   * VaultAccessEvent upsert
   */
  export type VaultAccessEventUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the VaultAccessEvent
     */
    select?: VaultAccessEventSelect<ExtArgs> | null
    /**
     * The filter to search for the VaultAccessEvent to update in case it exists.
     */
    where: VaultAccessEventWhereUniqueInput
    /**
     * In case the VaultAccessEvent found by the `where` argument doesn't exist, create a new VaultAccessEvent with this data.
     */
    create: XOR<VaultAccessEventCreateInput, VaultAccessEventUncheckedCreateInput>
    /**
     * In case the VaultAccessEvent was found with the provided `where` argument, update it with this data.
     */
    update: XOR<VaultAccessEventUpdateInput, VaultAccessEventUncheckedUpdateInput>
  }

  /**
   * VaultAccessEvent delete
   */
  export type VaultAccessEventDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the VaultAccessEvent
     */
    select?: VaultAccessEventSelect<ExtArgs> | null
    /**
     * Filter which VaultAccessEvent to delete.
     */
    where: VaultAccessEventWhereUniqueInput
  }

  /**
   * VaultAccessEvent deleteMany
   */
  export type VaultAccessEventDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which VaultAccessEvents to delete
     */
    where?: VaultAccessEventWhereInput
  }

  /**
   * VaultAccessEvent without action
   */
  export type VaultAccessEventDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the VaultAccessEvent
     */
    select?: VaultAccessEventSelect<ExtArgs> | null
  }


  /**
   * Enums
   */

  export const TransactionIsolationLevel: {
    ReadUncommitted: 'ReadUncommitted',
    ReadCommitted: 'ReadCommitted',
    RepeatableRead: 'RepeatableRead',
    Serializable: 'Serializable'
  };

  export type TransactionIsolationLevel = (typeof TransactionIsolationLevel)[keyof typeof TransactionIsolationLevel]


  export const ProtectedIdentifierScalarFieldEnum: {
    token: 'token',
    subjectId: 'subjectId',
    country: 'country',
    idType: 'idType',
    purpose: 'purpose',
    ciphertext: 'ciphertext',
    iv: 'iv',
    authTag: 'authTag',
    wrappedDek: 'wrappedDek',
    keyId: 'keyId',
    blindIndex: 'blindIndex',
    createdAt: 'createdAt',
    rotatedAt: 'rotatedAt',
    destroyedAt: 'destroyedAt'
  };

  export type ProtectedIdentifierScalarFieldEnum = (typeof ProtectedIdentifierScalarFieldEnum)[keyof typeof ProtectedIdentifierScalarFieldEnum]


  export const VaultAccessEventScalarFieldEnum: {
    id: 'id',
    token: 'token',
    actorId: 'actorId',
    actorService: 'actorService',
    action: 'action',
    reason: 'reason',
    twoPersonRequestId: 'twoPersonRequestId',
    result: 'result',
    createdAt: 'createdAt'
  };

  export type VaultAccessEventScalarFieldEnum = (typeof VaultAccessEventScalarFieldEnum)[keyof typeof VaultAccessEventScalarFieldEnum]


  export const SortOrder: {
    asc: 'asc',
    desc: 'desc'
  };

  export type SortOrder = (typeof SortOrder)[keyof typeof SortOrder]


  export const QueryMode: {
    default: 'default',
    insensitive: 'insensitive'
  };

  export type QueryMode = (typeof QueryMode)[keyof typeof QueryMode]


  export const NullsOrder: {
    first: 'first',
    last: 'last'
  };

  export type NullsOrder = (typeof NullsOrder)[keyof typeof NullsOrder]


  /**
   * Field references 
   */


  /**
   * Reference to a field of type 'String'
   */
  export type StringFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'String'>
    


  /**
   * Reference to a field of type 'String[]'
   */
  export type ListStringFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'String[]'>
    


  /**
   * Reference to a field of type 'DateTime'
   */
  export type DateTimeFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'DateTime'>
    


  /**
   * Reference to a field of type 'DateTime[]'
   */
  export type ListDateTimeFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'DateTime[]'>
    


  /**
   * Reference to a field of type 'Int'
   */
  export type IntFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Int'>
    


  /**
   * Reference to a field of type 'Int[]'
   */
  export type ListIntFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Int[]'>
    
  /**
   * Deep Input Types
   */


  export type ProtectedIdentifierWhereInput = {
    AND?: ProtectedIdentifierWhereInput | ProtectedIdentifierWhereInput[]
    OR?: ProtectedIdentifierWhereInput[]
    NOT?: ProtectedIdentifierWhereInput | ProtectedIdentifierWhereInput[]
    token?: UuidFilter<"ProtectedIdentifier"> | string
    subjectId?: UuidFilter<"ProtectedIdentifier"> | string
    country?: StringFilter<"ProtectedIdentifier"> | string
    idType?: StringFilter<"ProtectedIdentifier"> | string
    purpose?: StringFilter<"ProtectedIdentifier"> | string
    ciphertext?: StringFilter<"ProtectedIdentifier"> | string
    iv?: StringFilter<"ProtectedIdentifier"> | string
    authTag?: StringFilter<"ProtectedIdentifier"> | string
    wrappedDek?: StringFilter<"ProtectedIdentifier"> | string
    keyId?: StringFilter<"ProtectedIdentifier"> | string
    blindIndex?: StringFilter<"ProtectedIdentifier"> | string
    createdAt?: DateTimeFilter<"ProtectedIdentifier"> | Date | string
    rotatedAt?: DateTimeNullableFilter<"ProtectedIdentifier"> | Date | string | null
    destroyedAt?: DateTimeNullableFilter<"ProtectedIdentifier"> | Date | string | null
  }

  export type ProtectedIdentifierOrderByWithRelationInput = {
    token?: SortOrder
    subjectId?: SortOrder
    country?: SortOrder
    idType?: SortOrder
    purpose?: SortOrder
    ciphertext?: SortOrder
    iv?: SortOrder
    authTag?: SortOrder
    wrappedDek?: SortOrder
    keyId?: SortOrder
    blindIndex?: SortOrder
    createdAt?: SortOrder
    rotatedAt?: SortOrderInput | SortOrder
    destroyedAt?: SortOrderInput | SortOrder
  }

  export type ProtectedIdentifierWhereUniqueInput = Prisma.AtLeast<{
    token?: string
    AND?: ProtectedIdentifierWhereInput | ProtectedIdentifierWhereInput[]
    OR?: ProtectedIdentifierWhereInput[]
    NOT?: ProtectedIdentifierWhereInput | ProtectedIdentifierWhereInput[]
    subjectId?: UuidFilter<"ProtectedIdentifier"> | string
    country?: StringFilter<"ProtectedIdentifier"> | string
    idType?: StringFilter<"ProtectedIdentifier"> | string
    purpose?: StringFilter<"ProtectedIdentifier"> | string
    ciphertext?: StringFilter<"ProtectedIdentifier"> | string
    iv?: StringFilter<"ProtectedIdentifier"> | string
    authTag?: StringFilter<"ProtectedIdentifier"> | string
    wrappedDek?: StringFilter<"ProtectedIdentifier"> | string
    keyId?: StringFilter<"ProtectedIdentifier"> | string
    blindIndex?: StringFilter<"ProtectedIdentifier"> | string
    createdAt?: DateTimeFilter<"ProtectedIdentifier"> | Date | string
    rotatedAt?: DateTimeNullableFilter<"ProtectedIdentifier"> | Date | string | null
    destroyedAt?: DateTimeNullableFilter<"ProtectedIdentifier"> | Date | string | null
  }, "token">

  export type ProtectedIdentifierOrderByWithAggregationInput = {
    token?: SortOrder
    subjectId?: SortOrder
    country?: SortOrder
    idType?: SortOrder
    purpose?: SortOrder
    ciphertext?: SortOrder
    iv?: SortOrder
    authTag?: SortOrder
    wrappedDek?: SortOrder
    keyId?: SortOrder
    blindIndex?: SortOrder
    createdAt?: SortOrder
    rotatedAt?: SortOrderInput | SortOrder
    destroyedAt?: SortOrderInput | SortOrder
    _count?: ProtectedIdentifierCountOrderByAggregateInput
    _max?: ProtectedIdentifierMaxOrderByAggregateInput
    _min?: ProtectedIdentifierMinOrderByAggregateInput
  }

  export type ProtectedIdentifierScalarWhereWithAggregatesInput = {
    AND?: ProtectedIdentifierScalarWhereWithAggregatesInput | ProtectedIdentifierScalarWhereWithAggregatesInput[]
    OR?: ProtectedIdentifierScalarWhereWithAggregatesInput[]
    NOT?: ProtectedIdentifierScalarWhereWithAggregatesInput | ProtectedIdentifierScalarWhereWithAggregatesInput[]
    token?: UuidWithAggregatesFilter<"ProtectedIdentifier"> | string
    subjectId?: UuidWithAggregatesFilter<"ProtectedIdentifier"> | string
    country?: StringWithAggregatesFilter<"ProtectedIdentifier"> | string
    idType?: StringWithAggregatesFilter<"ProtectedIdentifier"> | string
    purpose?: StringWithAggregatesFilter<"ProtectedIdentifier"> | string
    ciphertext?: StringWithAggregatesFilter<"ProtectedIdentifier"> | string
    iv?: StringWithAggregatesFilter<"ProtectedIdentifier"> | string
    authTag?: StringWithAggregatesFilter<"ProtectedIdentifier"> | string
    wrappedDek?: StringWithAggregatesFilter<"ProtectedIdentifier"> | string
    keyId?: StringWithAggregatesFilter<"ProtectedIdentifier"> | string
    blindIndex?: StringWithAggregatesFilter<"ProtectedIdentifier"> | string
    createdAt?: DateTimeWithAggregatesFilter<"ProtectedIdentifier"> | Date | string
    rotatedAt?: DateTimeNullableWithAggregatesFilter<"ProtectedIdentifier"> | Date | string | null
    destroyedAt?: DateTimeNullableWithAggregatesFilter<"ProtectedIdentifier"> | Date | string | null
  }

  export type VaultAccessEventWhereInput = {
    AND?: VaultAccessEventWhereInput | VaultAccessEventWhereInput[]
    OR?: VaultAccessEventWhereInput[]
    NOT?: VaultAccessEventWhereInput | VaultAccessEventWhereInput[]
    id?: UuidFilter<"VaultAccessEvent"> | string
    token?: UuidFilter<"VaultAccessEvent"> | string
    actorId?: StringFilter<"VaultAccessEvent"> | string
    actorService?: StringFilter<"VaultAccessEvent"> | string
    action?: StringFilter<"VaultAccessEvent"> | string
    reason?: StringNullableFilter<"VaultAccessEvent"> | string | null
    twoPersonRequestId?: StringNullableFilter<"VaultAccessEvent"> | string | null
    result?: StringFilter<"VaultAccessEvent"> | string
    createdAt?: DateTimeFilter<"VaultAccessEvent"> | Date | string
  }

  export type VaultAccessEventOrderByWithRelationInput = {
    id?: SortOrder
    token?: SortOrder
    actorId?: SortOrder
    actorService?: SortOrder
    action?: SortOrder
    reason?: SortOrderInput | SortOrder
    twoPersonRequestId?: SortOrderInput | SortOrder
    result?: SortOrder
    createdAt?: SortOrder
  }

  export type VaultAccessEventWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    AND?: VaultAccessEventWhereInput | VaultAccessEventWhereInput[]
    OR?: VaultAccessEventWhereInput[]
    NOT?: VaultAccessEventWhereInput | VaultAccessEventWhereInput[]
    token?: UuidFilter<"VaultAccessEvent"> | string
    actorId?: StringFilter<"VaultAccessEvent"> | string
    actorService?: StringFilter<"VaultAccessEvent"> | string
    action?: StringFilter<"VaultAccessEvent"> | string
    reason?: StringNullableFilter<"VaultAccessEvent"> | string | null
    twoPersonRequestId?: StringNullableFilter<"VaultAccessEvent"> | string | null
    result?: StringFilter<"VaultAccessEvent"> | string
    createdAt?: DateTimeFilter<"VaultAccessEvent"> | Date | string
  }, "id">

  export type VaultAccessEventOrderByWithAggregationInput = {
    id?: SortOrder
    token?: SortOrder
    actorId?: SortOrder
    actorService?: SortOrder
    action?: SortOrder
    reason?: SortOrderInput | SortOrder
    twoPersonRequestId?: SortOrderInput | SortOrder
    result?: SortOrder
    createdAt?: SortOrder
    _count?: VaultAccessEventCountOrderByAggregateInput
    _max?: VaultAccessEventMaxOrderByAggregateInput
    _min?: VaultAccessEventMinOrderByAggregateInput
  }

  export type VaultAccessEventScalarWhereWithAggregatesInput = {
    AND?: VaultAccessEventScalarWhereWithAggregatesInput | VaultAccessEventScalarWhereWithAggregatesInput[]
    OR?: VaultAccessEventScalarWhereWithAggregatesInput[]
    NOT?: VaultAccessEventScalarWhereWithAggregatesInput | VaultAccessEventScalarWhereWithAggregatesInput[]
    id?: UuidWithAggregatesFilter<"VaultAccessEvent"> | string
    token?: UuidWithAggregatesFilter<"VaultAccessEvent"> | string
    actorId?: StringWithAggregatesFilter<"VaultAccessEvent"> | string
    actorService?: StringWithAggregatesFilter<"VaultAccessEvent"> | string
    action?: StringWithAggregatesFilter<"VaultAccessEvent"> | string
    reason?: StringNullableWithAggregatesFilter<"VaultAccessEvent"> | string | null
    twoPersonRequestId?: StringNullableWithAggregatesFilter<"VaultAccessEvent"> | string | null
    result?: StringWithAggregatesFilter<"VaultAccessEvent"> | string
    createdAt?: DateTimeWithAggregatesFilter<"VaultAccessEvent"> | Date | string
  }

  export type ProtectedIdentifierCreateInput = {
    token?: string
    subjectId: string
    country: string
    idType: string
    purpose: string
    ciphertext: string
    iv: string
    authTag: string
    wrappedDek: string
    keyId: string
    blindIndex: string
    createdAt?: Date | string
    rotatedAt?: Date | string | null
    destroyedAt?: Date | string | null
  }

  export type ProtectedIdentifierUncheckedCreateInput = {
    token?: string
    subjectId: string
    country: string
    idType: string
    purpose: string
    ciphertext: string
    iv: string
    authTag: string
    wrappedDek: string
    keyId: string
    blindIndex: string
    createdAt?: Date | string
    rotatedAt?: Date | string | null
    destroyedAt?: Date | string | null
  }

  export type ProtectedIdentifierUpdateInput = {
    token?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    country?: StringFieldUpdateOperationsInput | string
    idType?: StringFieldUpdateOperationsInput | string
    purpose?: StringFieldUpdateOperationsInput | string
    ciphertext?: StringFieldUpdateOperationsInput | string
    iv?: StringFieldUpdateOperationsInput | string
    authTag?: StringFieldUpdateOperationsInput | string
    wrappedDek?: StringFieldUpdateOperationsInput | string
    keyId?: StringFieldUpdateOperationsInput | string
    blindIndex?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    rotatedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    destroyedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
  }

  export type ProtectedIdentifierUncheckedUpdateInput = {
    token?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    country?: StringFieldUpdateOperationsInput | string
    idType?: StringFieldUpdateOperationsInput | string
    purpose?: StringFieldUpdateOperationsInput | string
    ciphertext?: StringFieldUpdateOperationsInput | string
    iv?: StringFieldUpdateOperationsInput | string
    authTag?: StringFieldUpdateOperationsInput | string
    wrappedDek?: StringFieldUpdateOperationsInput | string
    keyId?: StringFieldUpdateOperationsInput | string
    blindIndex?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    rotatedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    destroyedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
  }

  export type ProtectedIdentifierCreateManyInput = {
    token?: string
    subjectId: string
    country: string
    idType: string
    purpose: string
    ciphertext: string
    iv: string
    authTag: string
    wrappedDek: string
    keyId: string
    blindIndex: string
    createdAt?: Date | string
    rotatedAt?: Date | string | null
    destroyedAt?: Date | string | null
  }

  export type ProtectedIdentifierUpdateManyMutationInput = {
    token?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    country?: StringFieldUpdateOperationsInput | string
    idType?: StringFieldUpdateOperationsInput | string
    purpose?: StringFieldUpdateOperationsInput | string
    ciphertext?: StringFieldUpdateOperationsInput | string
    iv?: StringFieldUpdateOperationsInput | string
    authTag?: StringFieldUpdateOperationsInput | string
    wrappedDek?: StringFieldUpdateOperationsInput | string
    keyId?: StringFieldUpdateOperationsInput | string
    blindIndex?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    rotatedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    destroyedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
  }

  export type ProtectedIdentifierUncheckedUpdateManyInput = {
    token?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    country?: StringFieldUpdateOperationsInput | string
    idType?: StringFieldUpdateOperationsInput | string
    purpose?: StringFieldUpdateOperationsInput | string
    ciphertext?: StringFieldUpdateOperationsInput | string
    iv?: StringFieldUpdateOperationsInput | string
    authTag?: StringFieldUpdateOperationsInput | string
    wrappedDek?: StringFieldUpdateOperationsInput | string
    keyId?: StringFieldUpdateOperationsInput | string
    blindIndex?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    rotatedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    destroyedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
  }

  export type VaultAccessEventCreateInput = {
    id?: string
    token: string
    actorId: string
    actorService: string
    action: string
    reason?: string | null
    twoPersonRequestId?: string | null
    result: string
    createdAt?: Date | string
  }

  export type VaultAccessEventUncheckedCreateInput = {
    id?: string
    token: string
    actorId: string
    actorService: string
    action: string
    reason?: string | null
    twoPersonRequestId?: string | null
    result: string
    createdAt?: Date | string
  }

  export type VaultAccessEventUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    token?: StringFieldUpdateOperationsInput | string
    actorId?: StringFieldUpdateOperationsInput | string
    actorService?: StringFieldUpdateOperationsInput | string
    action?: StringFieldUpdateOperationsInput | string
    reason?: NullableStringFieldUpdateOperationsInput | string | null
    twoPersonRequestId?: NullableStringFieldUpdateOperationsInput | string | null
    result?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type VaultAccessEventUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    token?: StringFieldUpdateOperationsInput | string
    actorId?: StringFieldUpdateOperationsInput | string
    actorService?: StringFieldUpdateOperationsInput | string
    action?: StringFieldUpdateOperationsInput | string
    reason?: NullableStringFieldUpdateOperationsInput | string | null
    twoPersonRequestId?: NullableStringFieldUpdateOperationsInput | string | null
    result?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type VaultAccessEventCreateManyInput = {
    id?: string
    token: string
    actorId: string
    actorService: string
    action: string
    reason?: string | null
    twoPersonRequestId?: string | null
    result: string
    createdAt?: Date | string
  }

  export type VaultAccessEventUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    token?: StringFieldUpdateOperationsInput | string
    actorId?: StringFieldUpdateOperationsInput | string
    actorService?: StringFieldUpdateOperationsInput | string
    action?: StringFieldUpdateOperationsInput | string
    reason?: NullableStringFieldUpdateOperationsInput | string | null
    twoPersonRequestId?: NullableStringFieldUpdateOperationsInput | string | null
    result?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type VaultAccessEventUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    token?: StringFieldUpdateOperationsInput | string
    actorId?: StringFieldUpdateOperationsInput | string
    actorService?: StringFieldUpdateOperationsInput | string
    action?: StringFieldUpdateOperationsInput | string
    reason?: NullableStringFieldUpdateOperationsInput | string | null
    twoPersonRequestId?: NullableStringFieldUpdateOperationsInput | string | null
    result?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type UuidFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedUuidFilter<$PrismaModel> | string
  }

  export type StringFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringFilter<$PrismaModel> | string
  }

  export type DateTimeFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeFilter<$PrismaModel> | Date | string
  }

  export type DateTimeNullableFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel> | null
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeNullableFilter<$PrismaModel> | Date | string | null
  }

  export type SortOrderInput = {
    sort: SortOrder
    nulls?: NullsOrder
  }

  export type ProtectedIdentifierCountOrderByAggregateInput = {
    token?: SortOrder
    subjectId?: SortOrder
    country?: SortOrder
    idType?: SortOrder
    purpose?: SortOrder
    ciphertext?: SortOrder
    iv?: SortOrder
    authTag?: SortOrder
    wrappedDek?: SortOrder
    keyId?: SortOrder
    blindIndex?: SortOrder
    createdAt?: SortOrder
    rotatedAt?: SortOrder
    destroyedAt?: SortOrder
  }

  export type ProtectedIdentifierMaxOrderByAggregateInput = {
    token?: SortOrder
    subjectId?: SortOrder
    country?: SortOrder
    idType?: SortOrder
    purpose?: SortOrder
    ciphertext?: SortOrder
    iv?: SortOrder
    authTag?: SortOrder
    wrappedDek?: SortOrder
    keyId?: SortOrder
    blindIndex?: SortOrder
    createdAt?: SortOrder
    rotatedAt?: SortOrder
    destroyedAt?: SortOrder
  }

  export type ProtectedIdentifierMinOrderByAggregateInput = {
    token?: SortOrder
    subjectId?: SortOrder
    country?: SortOrder
    idType?: SortOrder
    purpose?: SortOrder
    ciphertext?: SortOrder
    iv?: SortOrder
    authTag?: SortOrder
    wrappedDek?: SortOrder
    keyId?: SortOrder
    blindIndex?: SortOrder
    createdAt?: SortOrder
    rotatedAt?: SortOrder
    destroyedAt?: SortOrder
  }

  export type UuidWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedUuidWithAggregatesFilter<$PrismaModel> | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedStringFilter<$PrismaModel>
    _max?: NestedStringFilter<$PrismaModel>
  }

  export type StringWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringWithAggregatesFilter<$PrismaModel> | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedStringFilter<$PrismaModel>
    _max?: NestedStringFilter<$PrismaModel>
  }

  export type DateTimeWithAggregatesFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeWithAggregatesFilter<$PrismaModel> | Date | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedDateTimeFilter<$PrismaModel>
    _max?: NestedDateTimeFilter<$PrismaModel>
  }

  export type DateTimeNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel> | null
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeNullableWithAggregatesFilter<$PrismaModel> | Date | string | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedDateTimeNullableFilter<$PrismaModel>
    _max?: NestedDateTimeNullableFilter<$PrismaModel>
  }

  export type StringNullableFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringNullableFilter<$PrismaModel> | string | null
  }

  export type VaultAccessEventCountOrderByAggregateInput = {
    id?: SortOrder
    token?: SortOrder
    actorId?: SortOrder
    actorService?: SortOrder
    action?: SortOrder
    reason?: SortOrder
    twoPersonRequestId?: SortOrder
    result?: SortOrder
    createdAt?: SortOrder
  }

  export type VaultAccessEventMaxOrderByAggregateInput = {
    id?: SortOrder
    token?: SortOrder
    actorId?: SortOrder
    actorService?: SortOrder
    action?: SortOrder
    reason?: SortOrder
    twoPersonRequestId?: SortOrder
    result?: SortOrder
    createdAt?: SortOrder
  }

  export type VaultAccessEventMinOrderByAggregateInput = {
    id?: SortOrder
    token?: SortOrder
    actorId?: SortOrder
    actorService?: SortOrder
    action?: SortOrder
    reason?: SortOrder
    twoPersonRequestId?: SortOrder
    result?: SortOrder
    createdAt?: SortOrder
  }

  export type StringNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringNullableWithAggregatesFilter<$PrismaModel> | string | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedStringNullableFilter<$PrismaModel>
    _max?: NestedStringNullableFilter<$PrismaModel>
  }

  export type StringFieldUpdateOperationsInput = {
    set?: string
  }

  export type DateTimeFieldUpdateOperationsInput = {
    set?: Date | string
  }

  export type NullableDateTimeFieldUpdateOperationsInput = {
    set?: Date | string | null
  }

  export type NullableStringFieldUpdateOperationsInput = {
    set?: string | null
  }

  export type NestedUuidFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedUuidFilter<$PrismaModel> | string
  }

  export type NestedStringFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringFilter<$PrismaModel> | string
  }

  export type NestedDateTimeFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeFilter<$PrismaModel> | Date | string
  }

  export type NestedDateTimeNullableFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel> | null
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeNullableFilter<$PrismaModel> | Date | string | null
  }

  export type NestedUuidWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedUuidWithAggregatesFilter<$PrismaModel> | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedStringFilter<$PrismaModel>
    _max?: NestedStringFilter<$PrismaModel>
  }

  export type NestedIntFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel>
    in?: number[] | ListIntFieldRefInput<$PrismaModel>
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel>
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntFilter<$PrismaModel> | number
  }

  export type NestedStringWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringWithAggregatesFilter<$PrismaModel> | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedStringFilter<$PrismaModel>
    _max?: NestedStringFilter<$PrismaModel>
  }

  export type NestedDateTimeWithAggregatesFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeWithAggregatesFilter<$PrismaModel> | Date | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedDateTimeFilter<$PrismaModel>
    _max?: NestedDateTimeFilter<$PrismaModel>
  }

  export type NestedDateTimeNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel> | null
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeNullableWithAggregatesFilter<$PrismaModel> | Date | string | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedDateTimeNullableFilter<$PrismaModel>
    _max?: NestedDateTimeNullableFilter<$PrismaModel>
  }

  export type NestedIntNullableFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel> | null
    in?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntNullableFilter<$PrismaModel> | number | null
  }

  export type NestedStringNullableFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringNullableFilter<$PrismaModel> | string | null
  }

  export type NestedStringNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringNullableWithAggregatesFilter<$PrismaModel> | string | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedStringNullableFilter<$PrismaModel>
    _max?: NestedStringNullableFilter<$PrismaModel>
  }



  /**
   * Aliases for legacy arg types
   */
    /**
     * @deprecated Use ProtectedIdentifierDefaultArgs instead
     */
    export type ProtectedIdentifierArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = ProtectedIdentifierDefaultArgs<ExtArgs>
    /**
     * @deprecated Use VaultAccessEventDefaultArgs instead
     */
    export type VaultAccessEventArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = VaultAccessEventDefaultArgs<ExtArgs>

  /**
   * Batch Payload for updateMany & deleteMany & createMany
   */

  export type BatchPayload = {
    count: number
  }

  /**
   * DMMF
   */
  export const dmmf: runtime.BaseDMMF
}