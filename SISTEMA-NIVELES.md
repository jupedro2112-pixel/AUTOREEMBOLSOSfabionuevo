# 🏆 Sistema de Niveles (tipo Stake) — Reembolsos dinámicos

Documento de especificación completo del sistema de niveles. Sirve para
entenderlo, mantenerlo o reimplementarlo en otra terminal/proyecto.

---

## 1. Concepto

El **nivel** de cada cliente depende de **cuánta plata cargó en el MES en curso**.
Cuanto más alto el nivel, **más alto el % de reembolso** (diario / semanal / mensual).

- El nivel **se reinicia cada mes**: cada cliente arranca de nuevo en Nivel 1
  al empezar el mes.
- El nivel y los porcentajes se calculan **100% en el servidor**, a partir de los
  datos reales de cargas/retiros de JUGAYGANA. El cliente **no** los puede manipular.

---

## 2. Tabla de niveles (la fuente de verdad)

| Nivel | Tier (UI) | Cargado en el mes      | Diario | Semanal | Mensual |
|-------|-----------|------------------------|--------|---------|---------|
| 1     | 🥉 Bronce   | $0 – $49.999           | **5%** | 3%      | 2%      |
| 2     | 🥈 Plata    | $50.000 – $99.999      | **6%** | 4%      | 3%      |
| 3     | 🥇 Oro      | $100.000 – $199.999    | **7%** | 5%      | 3%      |
| 4     | 💎 Platino  | $200.000 – $999.999    | **8%** | 5%      | 4%      |
| 5     | 👑 Diamante | $1.000.000 o más       | **10%**| 4%      | 4%      |

**Tramos:** límite inferior **inclusive**, superior **exclusivo**.
Ej: exactamente $50.000 → Nivel 2. Exactamente $1.000.000 → Nivel 5.

---

## 3. Cómo se calcula la plata del reembolso

1. Se obtienen los **depósitos del mes** del cliente desde JUGAYGANA → define el **nivel**.
2. Para cada reembolso (diario / semanal / mensual) se calcula la
   **pérdida neta del período**:

   ```
   pérdida_neta = max(0, depósitos_del_período − retiros_del_período)
   ```

3. **Monto del reembolso:**

   ```
   reembolso = round( pérdida_neta × (% del nivel correspondiente) )
   ```

> El % usado es el del nivel actual del cliente (según su carga del mes).
> El nivel sale de los **depósitos mensuales**, aunque el reembolso sea el diario
> o el semanal.

---

## 4. Dónde está implementado (proyecto AUTOREEMBOLSOS)

### Backend — `server.js`

- **`REFUND_LEVELS`** — la tabla de arriba como array. Tasas en fracción:

  ```js
  const REFUND_LEVELS = [
    { level: 1, min: 0,       max: 50000,    daily: 0.05, weekly: 0.03, monthly: 0.02 },
    { level: 2, min: 50000,   max: 100000,   daily: 0.06, weekly: 0.04, monthly: 0.03 },
    { level: 3, min: 100000,  max: 200000,   daily: 0.07, weekly: 0.05, monthly: 0.03 },
    { level: 4, min: 200000,  max: 1000000,  daily: 0.08, weekly: 0.05, monthly: 0.04 },
    { level: 5, min: 1000000, max: Infinity, daily: 0.10, weekly: 0.04, monthly: 0.04 }
  ];
  ```

- **`_refundLevelFor(monthlyDeposits)`** — devuelve el objeto del nivel que
  corresponde a esos depósitos mensuales.
- **`_refundLevelInfo(monthlyDeposits)`** — devuelve el nivel + el progreso
  (cuánto falta para subir al siguiente). Es lo que consume la UI.
- **`GET /api/refunds/status`** — expone el objeto `level` (ver shape abajo) y
  los `percentage` vigentes en cada bloque (daily/weekly/monthly).
- **`POST /api/refunds/daily`**, **`/weekly`**, **`/monthly`** — cada uno calcula
  el monto con la tasa del nivel (`_refundLevelFor(...).daily | .weekly | .monthly`).
  Ya **no** hay porcentajes fijos `8/5/3` hardcodeados.

### Frontend — `public/index.html`

- **`refreshMenuLevel()`** — dibuja la **tarjeta de nivel premium** dentro del
  menú deslizante: tier (Bronce→Diamante) con su ícono, los 3 %, una barra de
  progreso "te falta $X para Nivel N", y el aviso de que **se reinicia cada mes**.
- Botón **"VER CÓMO FUNCIONAN LOS NIVELES"** → abre `#levelsInfoModal` con la tabla.

---

## 5. Shape que devuelve `GET /api/refunds/status` (campo `level`)

```json
{
  "level": 3,
  "monthlyDeposits": 145000,
  "dailyPct": 7,
  "weeklyPct": 5,
  "monthlyPct": 3,
  "rates": { "daily": 0.07, "weekly": 0.05, "monthly": 0.03 },
  "isMax": false,
  "nextLevel": 4,
  "nextLevelAt": 200000,
  "remainingToNext": 55000,
  "pctToNext": 45,
  "resetsMonthly": true
}
```

| Campo             | Significado |
|-------------------|-------------|
| `level`           | Nivel actual (1–5) |
| `monthlyDeposits` | Lo cargado en el mes (base del nivel) |
| `dailyPct/weeklyPct/monthlyPct` | % de reembolso vigentes (enteros, ej. 7) |
| `rates`           | Los mismos % pero en fracción (0.07) |
| `isMax`           | `true` si ya es Nivel 5 |
| `nextLevel`       | Próximo nivel (o `null` si es máximo) |
| `nextLevelAt`     | Carga mensual necesaria para el próximo nivel |
| `remainingToNext` | Cuánto falta cargar ($) para subir |
| `pctToNext`       | Progreso (%) dentro del tramo actual hacia el próximo |
| `resetsMonthly`   | Siempre `true` (aviso de reinicio mensual) |

---

## 6. Resumen rápido (para otro dev)

- Nivel = por **carga mensual**, **se reinicia cada mes**.
- % de reembolso **según nivel** (ver tabla).
- `reembolso = pérdida_neta × % del nivel`.
- Todo **server-side** desde JUGAYGANA (no manipulable por el cliente).
- UI: tarjeta de nivel en el menú (Bronce→Diamante) con barra de progreso.

---

## 7. Para cambiar valores

- **Cambiar % o tramos:** editar `REFUND_LEVELS` en `server.js` (un solo lugar).
- **Agregar/quitar niveles:** agregar/quitar filas del array (mantener `min/max`
  contiguos; el último con `max: Infinity`).
- La UI (`refreshMenuLevel` y el modal `#levelsInfoModal`) muestra textos/tabla
  fijos: si cambiás la tabla, actualizá también esos textos para que coincidan.
