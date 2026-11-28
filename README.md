# Mentora

Regalías en Solana para quien le enseña a un agente de IA: la experta aporta su conocimiento, cobra un porcentaje de cada uso pagado y ese porcentaje no se puede cambiar sin su firma.

- **Demo en vivo:** _pendiente_
- **Video:** _pendiente_
- **Programa en devnet:** [`DLwrQyngJKDJzKtHegFKuLZTGkHwLtPYHeoHXuof3fXp`](https://explorer.solana.com/address/DLwrQyngJKDJzKtHegFKuLZTGkHwLtPYHeoHXuof3fXp?cluster=devnet) (con IDL publicado en la cadena)

> Proyecto del Dev3pack Global Hackathon (27 al 29 de noviembre de 2026), track principal de Solana. Este README se completa al cerrar cada etapa de construcción.

## Probarlo en un minuto

_Pendiente: se completa cuando la demo esté publicada._

1. Abrir la demo.
2. Pulsar **Probar sin billetera**.
3. Escribir una pregunta y pulsar **Pagar y preguntar**.
4. Ver la respuesta, el recibo en el explorador y cuánto recibió la experta.

No hace falta instalar una billetera ni conseguir SOL.

## El problema y por qué lo conozco

_Pendiente._

## Por qué necesita blockchain

El acuerdo entre la empresa y la experta tiene un desequilibrio: la empresa opera el agente, cobra y lleva las cuentas. Con un contrato o una base de datos, la experta depende de que la empresa informe bien los usos y pague. El programa quita esa dependencia:

- **El reparto ocurre en el mismo pago.** El cliente le paga al programa, no a la empresa. La parte de la experta queda separada en esa transacción y la empresa nunca puede retirarla.
- **El porcentaje no se cambia con una sola firma.** Una parte propone y la otra acepta. Si la empresa propone una rebaja e intenta aprobarla ella misma, el programa rechaza la transacción.
- **Cada uso deja un recibo público.** La experta puede contar los usos pagados sin pedirle nada a la empresa.
- **La participación es de la experta.** Puede cederla a otra billetera sin permiso de la empresa.

## Diagrama de la app

```mermaid
flowchart LR
    E[Empresa] -->|publica agente, propone aporte| W[Web Next.js]
    X[Experta] -->|acepta, retira, cede| W
    C[Cliente] -->|paga y pregunta| W
    W -->|transacciones firmadas| P[(Programa Mentora en Solana)]
    W -->|recibo + pregunta firmada| S[Servicio del agente]
    S -->|verifica el recibo| P
    S -->|conocimiento aceptado + pregunta| M[Modelo de lenguaje]
    P --- A[Cuenta Agent: fondos y acumulador]
    P --- K[Cuenta Contribution: porcentaje de la experta]
    P --- R[Cuenta Receipt: un uso pagado]
```

Recorrido de un pago:

```mermaid
sequenceDiagram
    participant C as Cliente
    participant P as Programa
    participant S as Servicio del agente
    participant X as Experta
    C->>P: pay_use (precio completo)
    P->>P: separa la parte de las expertas y crea el recibo
    C->>S: pregunta + recibo + firma
    S->>P: lee el recibo
    S-->>C: respuesta
    X->>P: claim_expert
    P-->>X: regalías acumuladas
```

## Integración con Solana

Programa propio en Rust con Anchor 1.1.2, en `programs/mentora/`. La columna de la web se completa al construir cada pantalla.

| Instrucción | Firma | Qué hace | Archivo del programa | Archivo de la web que la llama |
|---|---|---|---|---|
| `register_agent` | empresa | Publica un agente con su precio por uso | `programs/mentora/src/instructions/agent.rs` | _pendiente_ |
| `propose_contribution` | empresa | Propone el aporte de una experta con su porcentaje y la huella del conocimiento | `programs/mentora/src/instructions/contribution.rs` | _pendiente_ |
| `accept_contribution` | experta | Activa el aporte; desde ahí cobra | `programs/mentora/src/instructions/contribution.rs` | _pendiente_ |
| `pay_use` | cliente | Cobra el precio, reparte y crea el recibo | `programs/mentora/src/instructions/usage.rs` | _pendiente_ |
| `claim_expert` | experta | Liquida y retira sus regalías | `programs/mentora/src/instructions/claim.rs` | _pendiente_ |
| `claim_company` | empresa | Retira la parte de la empresa | `programs/mentora/src/instructions/claim.rs` | _pendiente_ |
| `propose_share_change` | empresa o experta | Propone un porcentaje nuevo; no cambia nada todavía | `programs/mentora/src/instructions/contribution.rs` | _pendiente_ |
| `accept_share_change` | la otra parte | Liquida lo ganado y aplica el porcentaje propuesto | `programs/mentora/src/instructions/contribution.rs` | _pendiente_ |
| `reject_share_change` | empresa o experta | Descarta la propuesta | `programs/mentora/src/instructions/contribution.rs` | _pendiente_ |
| `transfer_share` | experta | Cede la participación a otra billetera | `programs/mentora/src/instructions/contribution.rs` | _pendiente_ |

El recorrido completo contra devnet está en `app/scripts/devnet-demo.mjs`: publica un agente, propone y acepta un aporte de 30 %, hace dos pagos, intenta una rebaja que el programa rechaza y retira las regalías.

### Cómo se reparte un pago

Repartir a cada experta en cada pago obligaría a pasar todas sus cuentas en la transacción. El programa usa un acumulador (`acc_per_bps` en la cuenta `Agent`): cada pago suma lo ganado por punto base, y cada aporte liquida la diferencia desde su última liquidación. Así el costo de un pago no depende de cuántas expertas haya. La lógica está en `programs/mentora/src/instructions/usage.rs` y en `Contribution::settle` (`programs/mentora/src/state.rs`).

## Cuentas del programa

Definidas en `programs/mentora/src/state.rs`.

| Cuenta | Dirección derivada de | Qué guarda |
|---|---|---|
| `Agent` | `"agent"`, empresa, `agent_id` (u64 LE) | Precio, suma de porcentajes de expertas, usos, recaudación, saldo de la empresa y acumulador. También custodia los fondos pagados |
| `Contribution` | `"contribution"`, agente, índice (u16 LE) | Experta, huella SHA-256 del conocimiento, porcentaje vigente, propuesta de cambio pendiente y regalías |
| `Receipt` | `"receipt"`, agente, número de uso (u64 LE) | Quién pagó, cuánto y cuándo |

Los porcentajes se guardan en puntos base (3000 = 30 %). El texto del conocimiento no va en la cadena; solo su huella.

## Pruebas

Pruebas en Rust con `litesvm`, en `programs/mentora/tests/test_mentora.rs`.

```bash
anchor build
cargo test
```

- `flujo_completo_de_regalias`: pago sin expertas, aporte sin aceptar que no cobra, aceptación solo con la firma de la experta, reparto 70/30, rebaja que la empresa no puede aprobar sola, cambio de porcentaje con acuerdo de ambas partes, segunda experta, tope de 100 %, cesión, retiros y saldo final de la cuenta del agente igual a su renta mínima.
- `un_tercero_no_puede_cobrar_ni_ceder`: un tercero no puede proponer aportes, cobrar regalías, ceder una participación ni retirar la parte de la empresa.

## Instalación local

Requisitos: Rust, Solana CLI 3.1, Anchor 1.1.2 y Node 24.

```bash
anchor build
cargo test

cd app
npm install
node scripts/devnet-demo.mjs   # recorrido contra devnet; usa la billetera local como empresa
```

_Pendiente: aplicación web y variables de entorno._

## Qué existía antes del hackathon y qué se construyó durante él

**Antes (práctica, 23 al 25 de noviembre):** una primera versión del programa (las diez instrucciones y sus pruebas), desplegada en devnet con otro identificador, y el script de recorrido. Sirvió para validar el diseño.

**Durante el hackathon:** repositorio, billeteras e identificador de programa nuevos; el programa portado y desplegado de nuevo en devnet con su IDL; _pendiente: aplicación web, servicio del agente, modo "Probar sin billetera" y demo publicada._

## Límites conocidos y trabajo futuro

- El pago y la consulta ocurren en pasos separados. El servicio del agente comprueba el recibo; si la empresa lo modificara para atender sin recibo, esos usos no pagarían.
- El programa protege el reparto de lo que se paga; no obliga a la empresa a seguir operando el agente.
- La división entera deja como máximo unos pocos lamports sin asignar por pago, que quedan en la cuenta del agente.
- Un aporte propuesto y nunca aceptado no se puede cerrar.
- Todo corre en devnet. El programa no está auditado.
