<div align="center">
  <img src="assets/logo.png" alt="ContaVGA Logo" width="180" />
  <h1>ContaVGA</h1>
  <p><strong>Control financiero semanal, minimalista y 100% local para Android.</strong></p>
</div>

---

**ContaVGA** es una aplicación móvil desarrollada con **React Native + Expo** y base de datos **SQLite** local en el dispositivo. Está diseñada para registrar gastos diarios en segundos bajo un ciclo semanal (**domingo a sábado**), acumular automáticamente el dinero sobrante en un apartado de **Ahorro**, permitir elegir el origen de cada compra (**Semanal** o **Ahorro**) y consultar un **resumen mensual** combinado, todo sin cuentas, anuncios ni conexión a internet.

---

## Características principales

- **Presupuesto semanal general (domingo a sábado):** asigna cada domingo el presupuesto inicial de la semana (con acceso rápido para repetir el monto de la semana anterior) y agrega dinero extra al saldo semanal en cualquier momento con nota opcional.
- **Traspaso automático a Ahorro:** al iniciar una nueva semana, lo que sobró de la semana cerrada pasa automáticamente al apartado de **Ahorro**. Si te pasaste del presupuesto en una semana, el traspaso es `$0` y nunca se descuenta automáticamente de tu ahorro.
- **Origen configurable por gasto (`Semanal` o `Ahorro`):** al anotar un gasto puedes elegir si sale del presupuesto de la semana o de tu **Ahorro** (con aviso visual suave si el ahorro quedaría en negativo).
- **Recálculo retroactivo automático:** si editas o eliminas un gasto o adición de una semana ya cerrada, el traspaso a **Ahorro** de esa semana se recalcula automáticamente para mantener el saldo exacto.
- **Barra superior de navegación (Navbar):** alterna al instante entre vista de **`Gráfica`** (dona SVG + porcentaje por categoría) y **`Gastos`** (agrupados por sección de categoría), así como entre periodo **`Semana`** y **`Mes`** con navegación `< >`.
- **Resumen mensual combinado:** total gastado en el mes calendario con desglose visible (`Semanal` vs. `Ahorro`), gráfica de dona por categoría, total presupuestado y entradas a ahorro.
- **Categorías personalizables:** incluye 7 categorías iniciales (*Transporte, Desayuno, Despensa, Comida, Cenas, Golosinas, Salud*) con opción de crear, editar ícono/color o quitar categorías (si ya tienen historial se archivan para no perder reportes pasados).
- **Temas configurables:** modo **Claro**, **Oscuro** o **Automático** del sistema, más 5 paletas de acento minimalistas (*Esmeralda, Azul pizarra, Terracota, Lavanda y Monocromo*).
- **100% local con respaldo `.json`:** todos los datos viven en SQLite dentro del teléfono, con **Exportar respaldo** e **Importar respaldo** (validado y transaccional) para cambiar de equipo sin perder tu historial.

---

## Reglas financieras clave

| Regla | Comportamiento |
| --- | --- |
| **Semana lógica** | Corre de domingo `00:00:00` a sábado `23:59:59` en hora local (`week_id` = fecha `YYYY-MM-DD` del domingo). |
| **Presupuesto semanal total** | `initial_budget + suma(adiciones de la semana)`. |
| **Disponible semanal** | `presupuesto_total - gastos con origen 'Semanal'`. Los gastos pagados con `Ahorro` cuentan en su categoría y en el mes, pero no restan del disponible semanal. |
| **Cierre semanal** | `sobrante = max(0, presupuesto_total - gasto_semanal)`. Si `sobrante > 0`, se registra un movimiento `weekly_rollover` en Ahorro. |
| **Saldo de Ahorro** | `traspasos semanales + aportes manuales - gastos con origen 'Ahorro'`. Se permite saldo negativo con advertencia visual para no bloquear registros. |
| **Semanas entre dos meses** | Los gastos se agrupan en el mes calendario exacto de su fecha; el presupuesto semanal y su `weekly_rollover` se atribuyen al mes del domingo en que inició esa semana. |

---

## Stack tecnológico

- **Framework:** [Expo SDK 58](https://expo.dev) (`expo ~58.1.1`) + React Native (`0.88.1`) + React (`19.3.0`)
- **Lenguaje:** TypeScript (`~6.0.3`, modo `strict`)
- **Navegación:** `expo-router` (`src/app/`)
- **Base de datos local:** `expo-sqlite` (abstracción `SqlExecutor` desacoplada para pruebas reales)
- **Gráficas e íconos:** `react-native-svg` (dona y anillo de progreso) + `@expo/vector-icons` (`Ionicons`)
- **Respaldo en archivo:** `expo-file-system` + `expo-sharing` + `expo-document-picker`
- **Pruebas y calidad:** `vitest` + `node:sqlite` (SQLite real en memoria), `tsc --noEmit`, `eslint` (`eslint-config-expo`)
- **Compilación Android en la nube:** EAS Build (`eas.json`)

---

## Estructura del proyecto

```text
ContaVGA/
├── assets/                          # Icono, splash y logo.png de la aplicación
├── docs/superpowers/
│   ├── specs/                       # Documento de diseño aprobado
│   └── plans/                       # Plan de implementación
├── src/
│   ├── app/                         # Rutas de Expo Router
│   │   ├── _layout.tsx              # Stack principal, ThemeProvider y LaunchSplash
│   │   ├── index.tsx                # Pantalla principal (Navbar, Gráfica/Gastos, Semana/Mes)
│   │   ├── savings.tsx              # Saldo de Ahorro, aportes manuales e historial
│   │   ├── settings.tsx             # Temas, acceso a categorías y respaldo .json
│   │   └── categories.tsx           # Alta, edición y archivo/borrado de categorías
│   ├── components/
│   │   ├── BudgetModal.tsx          # Gestión de presupuesto inicial y adiciones de saldo
│   │   ├── CategoryBreakdownList.tsx# Lista de tarjetas por categoría con porcentaje
│   │   ├── DonutChart.tsx           # Gráfica de dona SVG
│   │   ├── ExpenseModal.tsx         # Modal rápido para crear/editar gastos (Semanal/Ahorro)
│   │   ├── GroupedExpensesList.tsx  # Gastos agrupados por secciones de categoría
│   │   ├── LaunchSplash.tsx         # Pantalla animada de bienvenida con el logo
│   │   ├── ProgressRing.tsx         # Anillo SVG de consumo semanal
│   │   └── TopNavbar.tsx            # Barra superior (Gráfica/Gastos, Semana/Mes, rango)
│   ├── context/
│   │   └── AppDataContext.tsx       # Arranque SQLite, cierre de semanas y refresco reactivo
│   ├── db/
│   │   ├── backup.ts                # Exportación, validación y restauración atómica .json
│   │   ├── repository.ts            # Repositorio SQLite (semanas, gastos, ahorro, ajustes)
│   │   ├── schema.ts                # Tablas SQLite, índices y categorías iniciales
│   │   └── sqliteAdapter.ts         # Adaptador de expo-sqlite hacia SqlExecutor
│   ├── domain/
│   │   ├── calculations.ts          # Cálculos puros semanales, mensuales y de ahorro
│   │   └── dates.ts                 # Utilidades de fechas locales, rangos y formato moneda
│   ├── theme/
│   │   └── themes.tsx               # Modos Claro/Oscuro/Sistema y 5 paletas de acento
│   └── types/
│       └── models.ts                # Tipos TypeScript del dominio y respaldo
├── tests/
│   ├── sqliteHelper.ts              # Ejecutor SQLite en memoria con node:sqlite (Node 24)
│   ├── domain.test.ts               # Pruebas de fechas y cálculos financieros
│   ├── repository.test.ts           # Pruebas de repositorio con SQLite real
│   └── backup.test.ts               # Pruebas de exportación, validación y restauración
├── app.json                         # Configuración Expo, iconos, splash y paquete Android
├── eas.json                         # Perfiles de EAS Build (preview .apk y production)
└── package.json                     # Dependencias y scripts del proyecto
```

---

## Requisitos e instalación en tu PC

### Requisitos previos
- **Node.js 24+** y **npm**
- **Git**
- Un teléfono **Android** con **Expo Go** (para pruebas rápidas sin compilar `.apk`)

### 1. Clonar e instalar dependencias

```powershell
git clone https://github.com/JaimeVGA/ContaVGA.git
cd ContaVGA
npm install
```

### 2. Probar en tu Android con Expo Go

Conecta tu PC y tu teléfono Android a la misma red Wi-Fi, abre **Expo Go** en tu celular y ejecuta:

```powershell
npx expo start
```

Escanea el código QR desde **Expo Go**. *(Si tu red bloquea la conexión local, usa `npx expo start --tunnel`).*

---

## Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm start` | Inicia el servidor de desarrollo de Expo (`expo start`). |
| `npm run typecheck` | Ejecuta verificación estricta de tipos con TypeScript (`tsc --noEmit`). |
| `npm test` | Ejecuta la suite completa de pruebas con Vitest y SQLite real en memoria (`vitest run`). |
| `npm run lint` | Ejecuta ESLint con la configuración oficial de Expo (`expo lint`). |

---

## Generar archivo `.apk` instalable para Android

El proyecto incluye el perfil `preview` en `eas.json` listo para compilar un `.apk` en la nube con **EAS Build** (sin necesidad de instalar Android Studio en tu computadora):

```powershell
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

Al finalizar la compilación, EAS entregará un enlace y código QR para descargar e instalar directamente el `.apk` en tu dispositivo Android.

---

## Respaldo y migración entre dispositivos

1. Ve a **Configuración (`⚙️`) → Respaldo local → Exportar respaldo (.json)** y guarda el archivo en tu nube personal, correo o PC.
2. En tu nuevo teléfono, instala **ContaVGA**, entra a **Configuración (`⚙️`) → Importar respaldo (.json)** y selecciona tu archivo `.json`.
3. La app valida la estructura del archivo y solicita confirmación antes de restaurar todas tus semanas, presupuestos, gastos, ahorros, categorías y tema de forma transaccional.

---

## Licencia

Distribuido bajo licencia **MIT**. Consulta el archivo [LICENSE](LICENSE) para más detalles.
