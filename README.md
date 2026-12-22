# Up to 40%

*by OmT Finance*

Versión **2.5.0** (se muestra en la pantalla de inicio). Las correcciones y ajustes suben el último número (1.0.1); las novedades, el del medio (1.1.0).

App web instalable (PWA) para llevar el control de los días de teletrabajo por trimestre, con un límite del 40% de los días laborables.

## Funcionamiento

- Pantalla de inicio sin botón: el logo se ve nítido un instante (el arco se dibuja) y se pasa sola a los calendarios con una transición de cristal difuminado (≈2,9 s en total).
- Siempre en vertical: en Android la app instalada se bloquea en vertical; en iPhone, que no permite bloquearla, se muestra un aviso para girar el móvil.
- Calendario de cada trimestre (Q1: ene–mar, Q2: abr–jun, Q3: jul–sep, Q4: oct–dic), que se cambia desde la barra inferior. Al tocar el nombre del trimestre se vuelve al actual.
- Festivos nacionales de España marcados automáticamente (incluido Viernes Santo, que se calcula cada año).
- **Nóminas**: los días de cobro de la planta (`pays` en `PLANTS`: Getafe dic. 2026 y 2027, con las pagas extra) se ven con un anillo dorado y un billete; **Otros › Nómina** marca otros a mano (un toque nómina, otro paga extra, otro nada), sin cambiar el tipo de día (`data.pays`, se sincroniza). El día de cobro, al abrir la app, sale un aviso emergente una vez.
- **Avisos** (⋯ › Ajustes › Avisos, por dispositivo; si no están activos sale arriba un aviso con «Activar» y «Ahora no», que lo oculta 7 días): notificaciones push aunque la app esté cerrada, como en DocCTRL. La app calcula la lista (`reminderList()`: cobro de nómina, por encima del 40 %, final del trimestre en riesgo, días que caducan y víspera de festivos), la guarda en IndexedDB y sube a `api/push` solo los días; el cron diario de Vercel (`/api/push?run`, 7:00 UTC) manda un push vacío y el service worker enseña los avisos. Usa la misma base de datos Upstash (claves `u40:dev:`, `u40:p:`, `u40:vapid`).
- **Resumen en tarjeta** (arriba, como la de BingAPP): disponibles del trimestre, anillo con el cupo gastado, % de teletrabajo a hoy y pendientes del año; al tocarla, `openSummaryPop()` abre el resumen grande (reparto del trimestre, laborables, permitidos, pendientes).
- **Calendario de planta** (⋯ › Mis días › Cambiar calendario, por dispositivo): Getafe (por defecto) o Sevilla. Sus festivos locales y días libres (`PLANTS` en `app.js`) se marcan solos como festivos; el nombre sale arriba junto al título. Getafe 2027 viene del calendario «Jornada general y partida» de Airbus Getafe; Sevilla 2027 viene del calendario laboral (provisional) de San Pablo, sin días de cobro marcados.
- Tipos de día (se desmarcan volviendo a tocar el día). Seis botones: Teletrabajo, Libre disposición, Vacaciones y Otros abren un menú con sus variantes; Días con horas y Festivo van solos:
  - **Teletrabajo**: suma 1.
  - **Medio día teletrabajo**: suma 0,5.
  - **Libre disposición**, **Vacaciones**, **Vacaciones año anterior**, **Días con horas** y **Festivo**: no cuentan como laborables.
  - **Medio día libre**: cuenta medio laborable y consume medio día de libre disposición; se puede combinar con medio día de teletrabajo.
  - **Otros** abre un menú con **Días que no caducan** (no cuentan como laborables; se suman con el + del menú ⋯ → Mis días → Días que no caducan y se gastan al marcarlos), **Médico**, **Bajas** y **Otros** (estos tres cuentan como laborables sin teletrabajo).
  - **Otros** (baja, médico…): cuenta como laborable, pero no como teletrabajo.
- **Días laborables** = días entre semana − festivos − libre disposición − vacaciones (también del año anterior) − días con horas (los medios días libres, la mitad).
- **Días pendientes**: vacaciones del año (21 por defecto), vacaciones del año anterior (hasta el 30 de junio) libre disposición (4 por defecto, caducan el 31 de diciembre) y días que no caducan. Los días de cada año se cambian en el menú ⋯ → Mis días → Días de vacaciones y libre.
- **Novedades**: tras una actualización, al entrar aparece un aviso con los cambios (con «No volver a mostrar»).
- **Días permitidos** = 40% de los laborables, redondeado al medio día más cercano (21,3 → 21,5; 21,2 → 21).
- **Disponibles** = permitidos − teletrabajo marcado.
- **Teletrabajo** (tercer cuadro, «a hoy»): % de teletrabajo sobre los laborables del trimestre transcurridos hasta hoy, incluido; cambia cada día. En trimestres pasados muestra el del trimestre entero y en los futuros, «—».

El menú ⋯ va por bloques desplegables (al abrir uno se cierra el otro): **Ir al trimestre actual**; **Mis días** (días de vacaciones y libre, días que no caducan, cambiar calendario); **Ajustes** (avisos y opciones de visualización: estilo Apple por defecto u OmT, modo oscuro, claro o automático y, en OmT, cuatro fondos: Glaciar, Coral, Menta y Ámbar); **Nube y copias** (sincronización, exportar e importar calendario) y **Ayuda** (instrucciones de uso e información).

Los datos se guardan en el propio dispositivo (`localStorage` `teletrabajo:v1`) y, si se activa, en la nube cifrados (`u40:acct:*` en Upstash). Sin cuenta, para pasarlos a otro dispositivo usa exportar e importar calendario.

### Sincronización en la nube

Menú ⋯ → Nube y copias → Sincronización en la nube: cuenta con usuario y contraseña (crearla es libre, sin clave de registro, con un límite de 5 cuentas nuevas por IP al día). El calendario se cifra en el dispositivo (PBKDF2 + AES-256-GCM) antes de subirse a `api/sync`; el servidor solo guarda un bloque ilegible. Se fusiona día a día: de cada día gana el cambio más reciente (también al desmarcarlo), igual que los días por año y los que no caducan. El modo y el fondo son de cada dispositivo.

Requiere conectar **Upstash Redis** al proyecto en Vercel (Storage → Upstash Redis, la misma base de datos que las otras apps) y volver a desplegar. Abrir `/api/sync` en el navegador dice si está configurado (`configured: true`).

### Formato del calendario exportado

Archivo de texto plano (`.txt`), una línea por día marcado con la fecha y el tipo separados por un tabulador. Las líneas que empiezan por `#` se ignoran:

```
# Q3 2026
2026-07-01	Teletrabajo
2026-07-02	Medio día teletrabajo
2026-07-06	Vacaciones
```

Al importar se aceptan también espacios, `;` o `,` como separador, y el tipo sin tildes ni mayúsculas.

- **Invítame a un café**: al final de la pantalla, un botón discreto lleva a la página de donaciones (ko-fi.com/omtapps).

## Seguridad

- **Política de seguridad (CSP) y cabeceras** en `vercel.json`, como en las demás apps de OmT: solo se ejecuta código de la propia app (nada en línea: lo que iba en `index.html` está en `boot.js`), solo se conecta a su propio servidor, no se puede incrustar en otra web (`frame-ancestors 'none'`), `nosniff`, `no-referrer` y sin permiso de cámara, micrófono ni ubicación.

## Analítica

Vercel Web Analytics (activado en el proyecto de Vercel, sin cookies). La app es una sola página, así que cada función se cuenta como una página virtual con `track()` en `app.js`: las del menú ⋯ (`/sincronizacion`, `/exportar`…), los tipos de día (`/tipo/vacaciones`…) y `/cafe`. Solo se envía el nombre de la función, nunca los datos del calendario.

## Instalar en el móvil

En móvil y tablet, al entrar aparece un aviso con estos pasos (adaptados a iPhone/iPad o Android). Sale cada vez hasta que se marca «No mostrar más», y no aparece en escritorio ni cuando la app ya se abre desde el icono de la pantalla de inicio.

- **iPhone (Safari):** Compartir → «Añadir a pantalla de inicio».
- **Android (Chrome):** menú ⋮ → «Instalar aplicación».

## Desarrollo

Es un sitio estático sin dependencias ni paso de compilación. Para probarlo en local:

```bash
python3 -m http.server 8000
```

Al cambiar archivos, sube la versión de `CACHE` en `sw.js` para que los móviles instalados descarguen la nueva versión.

## Despliegue

Importa el repositorio en [Vercel](https://vercel.com/new) con el preset **Other** (sin comando de compilación). Cada `git push` a `main` se despliega automáticamente.
