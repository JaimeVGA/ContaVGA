# ContaVGA — Documento de Diseño

**Fecha:** 2026-12-07
**Tamaño del proyecto:** Proyecto completo (app móvil Android desde cero)
**Tecnología elegida:** React Native + Expo SDK 58 (TypeScript, Expo Router) + SQLite 100% local (`expo-sqlite`)

---

## 1. Propósito y el "por qué"

Aplicación personal para Android que permite controlar gastos **semana a semana** de forma rápida y minimalista:
- Cada **domingo** el usuario asigna un presupuesto inicial para la semana (pudiendo sumar dinero extra durante la semana si recibe o agrega saldo).
- Durante la semana anota sus gastos por categoría (*Transporte, Desayuno, Despensa, Comida, Cenas, Golosinas, Salud* y categorías personalizadas).
- Lo que **sobra** al cerrar la semana pasa automáticamente a un apartado de **Ahorro**, y en ciertas compras el usuario puede elegir si el gasto sale del **Presupuesto semanal** o del **Ahorro**.
- Al final del mes (o en cualquier momento) puede consultar un **resumen mensual** combinado.

---

## 2. Objetivos, no-objetivos y anti-objetivos

### Objetivos
- Registrar un gasto en 2–3 toques desde la pantalla principal.
- Ver de inmediato cuánto queda **Disponible** de la semana y cuánto hay acumulado en **Ahorro**.
- Alternar desde una barra superior (**navbar**) entre vista de **Gráfica** y vista de **Gastos** por secciones, y entre periodo **Semana** y **Mes** con navegación `< >`.
- Funcionar **100% local y sin internet**, con exportación e importación de respaldo (`.json`) para cambiar de teléfono sin perder datos.
- Ofrecer una interfaz minimalista con **temas configurables** (Claro / Oscuro / Automático + 5 paletas de acento).

### No-objetivos (v1)
- Cuentas de usuario, inicio de sesión o sincronización en la nube.
- Conexión con bancos o lectura automática de SMS/notificaciones.
- Presupuestos o topes individuales por categoría (presupuesto único semanal general).
- Multimoneda o presupuestos compartidos.

### Anti-objetivos
- Formularios largos o pantallas saturadas que hagan pesado anotar un gasto en la calle.
- Descuentos automáticos del **Ahorro** sin permiso del usuario cuando se rebasa el presupuesto semanal.
- Pérdida de historial al editar o eliminar una categoría.

---

## 3. Enfoques considerados

1. **React Native + Expo (TypeScript + `expo-sqlite` + Expo Router) — ELEGIDO:** aprovecha Node.js 24 instalado en la PC del usuario, permite probar en vivo en Android con **Expo Go** y generar `.apk` instalable en la nube mediante **EAS Build** sin instalar Android Studio.
2. **PWA instalable (React + Vite + IndexedDB):** sin compilación de `.apk`, pero depende de Chrome y requiere alojamiento web para instalarla.
3. **Android Nativo (Kotlin + Jetpack Compose + Room):** máximo control nativo, pero exige instalar Android Studio, JDK y Android SDK localmente.

---

## 4. Reglas de negocio

### 4.1 Ciclo semanal (Domingo a Sábado)
- Cada semana corre de **domingo 00:00:00 a sábado 23:59:59** en hora local del dispositivo (`week_id = YYYY-MM-DD` del domingo).
- Presupuesto semanal total: `presupuesto_total = initial_budget + SUM(budget_additions)`.
- Gastado semanal: suma de gastos de esa semana con `source = 'weekly'`.
- Disponible semanal: `presupuesto_total - gastado_semanal` (puede ser negativo si se excedió).

### 4.2 Cierre de semana y Ahorro
- Al abrir la app en una semana nueva, cada semana anterior sin cerrar calcula `sobrante = max(0, presupuesto_total - gastado_semanal)`.
- Si `sobrante > 0`, se registra un movimiento `weekly_rollover` en **Ahorro**. Si la semana terminó en negativo, el traspaso a Ahorro es `$0` y nunca se descuenta del Ahorro.
- Si la semana actual no tiene presupuesto inicial configurado, aparece una tarjeta contextual arriba para definirlo (con acceso rápido a "Repetir presupuesto de la semana anterior").
- Saldo total de **Ahorro**: `+ weekly_rollover + manual_deposit - gastos con source = 'savings'`. Se permite saldo negativo con aviso visual suave para no bloquear al usuario.
- Si se edita, agrega o elimina un gasto o adición en una semana ya cerrada, el movimiento `weekly_rollover` de esa semana se recalcula automáticamente para mantener el saldo exacto.

### 4.3 Gastos y Categorías
- Campos de gasto: monto (> 0), categoría, origen (`Semanal` por defecto o `Ahorro`), fecha/hora editable y nota opcional.
- Un gasto con origen `Ahorro` cuenta en los totales de su categoría (semana y mes), no resta del presupuesto semanal disponible y muestra una insignia discreta `Ahorro`.
- Categorías iniciales: *Transporte, Desayuno, Despensa, Comida, Cenas, Golosinas, Salud*. CRUD completo en Configuración; si tiene gastos históricos, al eliminarse se archiva (`is_archived = 1`) para preservar reportes.

### 4.4 Resumen mensual
- Agrupa gastos por **mes calendario** (`YYYY-MM`, día 1 al último día del mes).
- Combina gastos de `Semanal` y `Ahorro` con desglose visible.
- Semanas que cruzan cambio de mes atribuyen su presupuesto semanal y `weekly_rollover` al mes del domingo en que inició esa semana (`week_id`).

---

## 5. Interfaz y pantallas (Expo Router en `src/app/`)

- **`/` (`index.tsx`) — Inicio:**
  - **Navbar superior:** `ContaVGA` + Configuración (`⚙️`), selector `Gráfica` | `Gastos`, selector `Semana` | `Mes` y navegación `< rango >`.
  - **Tarjetas resumen (2 columnas):** en Semana → **Disponible** (anillo SVG, toque abre gestor de presupuesto y adiciones de saldo) y **Ahorro** (toque abre `/savings`); en Mes → **Gastado del mes** (desglose Semanal / Ahorro) y **Entró a Ahorro**.
  - **Vista `Gráfica`:** gráfica de dona SVG con total al centro + lista de tarjetas por categoría.
  - **Vista `Gastos`:** gastos agrupados por secciones de categoría con subtotal; toque abre edición/borrado.
  - **FAB `+`:** bottom-sheet rápido para registrar gasto.
- **`/savings` (`savings.tsx`):** saldo total de Ahorro, formulario para agregar aporte manual e historial cronológico.
- **`/settings` (`settings.tsx`):** tema (Claro / Oscuro / Automático + 5 paletas de acento), acceso a `/categories`, y **Exportar / Importar respaldo `.json`** con validación y confirmación previa.
- **`/categories` (`categories.tsx`):** lista, creación, edición y archivo/eliminación de categorías.
