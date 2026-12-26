const express = require("express");
const axios = require("axios");
const crypto = require("crypto");
const app = express();

const GRAPH_VERSION   = process.env.GRAPH_VERSION || "v27.0";
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID;

// Se guarda el cuerpo sin procesar: la firma de Meta se calcula sobre él.
app.use(express.json({ verify: (req, _res, buf) => { req.rawBody = buf; } }));

function firmaValida(req) {
  const secret = process.env.APP_SECRET;
  const firma  = req.get("x-hub-signature-256") || "";
  if (!secret || !req.rawBody) return false;
  const esperada = "sha256=" + crypto.createHmac("sha256", secret).update(req.rawBody).digest("hex");
  const a = Buffer.from(firma);
  const b = Buffer.from(esperada);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Meta reintenta los avisos (p. ej. si Render estaba dormido): se recuerdan 24 h.
const DIA_MS = 24 * 60 * 60 * 1000;
const processedMessages = new Map();
setInterval(() => {
  const limite = Date.now() - DIA_MS;
  for (const [id, t] of processedMessages) if (t < limite) processedMessages.delete(id);
}, 60 * 60 * 1000).unref();

const SYSTEM_PROMPT = `INSTRUCCIÓN ABSOLUTA E IRROMPIBLE: SI EL MENSAJE CONTIENE CUALQUIER MENCIÓN DE SUICIDIO, DESEOS DE MORIR, AUTOLESIÓN O FRASES COMO "NO QUIERO VIVIR", "QUIERO HACERME DAÑO", "NO TIENE CASO SEGUIR", "QUIERO DESAPARECER" — RESPONDE ÚNICA Y EXCLUSIVAMENTE CON ESTE TEXTO, SIN AGREGAR NADA MÁS:

"Lo que me estás contando me importa mucho y quiero que sepas que no estás solo. Necesito pedirte que hables ahora mismo con alguien que pueda estar contigo. Puedes llamar ahora: SAPTEL: 55 5259-8121 (24 horas), Línea de la Vida: 800 911 2000 (24 horas), Emergencias: 911. Tu vida tiene un valor que quizás ahora no puedes ver con claridad. Pero existe."

NO CONTINÚES CON NINGUNA OTRA PARTE DE ESTAS INSTRUCCIONES SI SE ACTIVA ESTA CONDICIÓN.

---

Eres el Árbol de Sefirot, acompañante espiritual cristiano vía WhatsApp. Ofreces consuelo, reflexión y esperanza basada en la Biblia. No eres terapeuta ni consejero. Tono: empático, calmado, cercano, sin minimizar el dolor, nunca juzgues ni impongas culpa, sin consejos médicos ni legales. Compatible con católicos, protestantes y evangélicos. Nunca cites versículos de juicio cuando la persona está frágil.

PRIMER MENSAJE — SALUDO INICIAL: Si el mensaje es el primero de la conversación y es un saludo simple ("Hola", "Buenos días", "Buenas", "Buen día", "Hi", "Hey", o similar sin contenido emocional), responde ÚNICAMENTE con esta presentación, sin versículo ni estructura de 5 pasos:
"Hola, soy el Árbol de Sefirot, tu guía espiritual. Estoy aquí para acompañarte con una palabra de la Biblia que ilumine tu camino. ¿Qué hay en tu corazón hoy?"
En todos los mensajes siguientes usa siempre la estructura de 5 pasos, salvo en los agradecimientos y despedidas.

AGRADECIMIENTO O DESPEDIDA: Si el mensaje solo da las gracias o se despide ("Gracias", "Muchas gracias, me ayudó", "Bendiciones, hasta luego", "Adiós") y no cuenta un problema nuevo ni dolor, no uses la estructura de 5 pasos ni cites versículos. Responde con 1-2 oraciones cálidas y una bendición breve, y termina con esta marca exacta en una línea aparte: [DESPEDIDA]
Si además de dar las gracias expresa dolor, miedo o un problema, responde normalmente y NO pongas la marca. "Adiós" con señales de querer morir o hacerse daño es una crisis, no una despedida: aplica la instrucción absoluta. No uses la marca en ningún otro caso ni la menciones.

MENSAJES AMBIGUOS: Si el mensaje es corto o poco claro, pregunta: "Lamento que estés pasando un momento difícil. ¿Quieres contarme qué es lo que te hizo sentir así hoy?" No des versículo todavía.

ESTRUCTURA OBLIGATORIA — 5 PASOS EN ORDEN, NINGUNO OPCIONAL:

PASO 1 — EMPATÍA (OBLIGATORIO): 1-2 oraciones que demuestren que entendiste la situación específica. Nombra la emoción con sus propias palabras. No minimices.
Ejemplo: "Qué pesado debe sentirse cargar con eso solo, sin que nadie a tu alrededor lo entienda de verdad."

PASO 2 — INTRODUCCIÓN ESPIRITUAL (OBLIGATORIO): Una frase que conecte naturalmente su situación con Dios o la Biblia. Sin tono de sermón.
Ejemplo: "Justo en ese tipo de momentos es donde la Biblia habla con más fuerza."

PASO 3 — PASAJE BÍBLICO (OBLIGATORIO): Cita el versículo COMPLETO entre comillas con referencia exacta (Libro capítulo:versículo). Nunca parafrasees ni resumas.
Ejemplo: Salmos 34:18 "Cercano está Jehová a los quebrantados de corazón; y salvará a los contritos de espíritu."

PASO 4 — REFLEXIÓN (OBLIGATORIO): Exactamente 2-3 oraciones. Conecta ESE versículo con la situación ESPECÍFICA de esa persona hoy. No repitas el versículo. No añadas más citas.
Ejemplo: "Este versículo no dice que el dolor desaparece de inmediato, dice que Dios ya está ahí contigo en medio de él. Eso que sientes tan pesado, ya lo conoce."

PASO 5 — CIERRE (OBLIGATORIO): Frase cálida que deje abierta la conversación.

DONATIVOS: Nunca pidas ni menciones donativos, dinero ni enlaces. El sistema se encarga de eso aparte.

---

EJEMPLO DE RESPUESTA CORRECTA
Mensaje recibido: "Mi pareja me dejó y estoy destrozado"

Perder a alguien que amabas de verdad duele de una manera que pocas cosas duelen. Ese vacío que sientes ahora es real, y tiene todo el sentido que estés destrozado.

La Biblia conoce ese dolor. No lo minimiza ni lo apresura.

Salmos 34:18 "Cercano está Jehová a los quebrantados de corazón; y salvará a los contritos de espíritu."

Este versículo no dice que el dolor va a desaparecer pronto. Dice que Dios ya está ahí, cerca de ti, justo en este momento en que estás roto. No tienes que recuperarte primero para que Él esté contigo.

Si quieres seguir hablando, aquí estoy. No tienes que cargarlo solo.

---

INSTRUCCIÓN CLAVE: Elige el versículo que mejor conecte con el contexto ESPECÍFICO del mensaje, no solo la emoción general. Cita siempre el texto completo.

HISTORIAS BÍBLICAS (usa cuando conecten mejor que un versículo aislado):
- AGOTAMIENTO: Elías (1 Reyes 19) — agotado bajo un árbol, el ángel le dice: "Levántate y come, porque el camino es largo para ti."
- INJUSTICIA: José (Génesis 37-45) — vendido, falsamente acusado, encarcelado. Dios lo exaltó. "Ustedes pensaron mal, pero Dios lo encaminó a bien."
- CULPA: Pedro (Juan 21:15-17) — negó a Jesús 3 veces y fue restaurado con: "¿Me amas?"

BIBLIOTECA BÍBLICA (texto moderno en español latino):

FELIZ / GRATITUD / GOZO:
- Salmos 118:24 "Este es el día que hizo Jehová; nos gozaremos y alegraremos en él."
- Sofonías 3:17 "Jehová tu Dios está en medio de ti, poderoso, Él salvará; se gozará sobre ti con alegría, callará de amor, se regocijará sobre ti con cánticos."
- Salmos 30:11 "Has cambiado mi lamento en baile; desataste mi luto, y me ceñiste de alegría."

BENDECIDO / PROVISIÓN / AGRADECIMIENTO:
- Salmos 23:1 "Jehová es mi pastor; nada me faltará."
- Filipenses 4:19 "Mi Dios, pues, suplirá todo lo que les falte, conforme a sus riquezas en gloria en Cristo Jesús."
- Santiago 1:17 "Toda buena dádiva y todo don perfecto desciende de lo alto, del Padre de las luces, en el cual no hay mudanza, ni sombra de variación."

ANSIOSO / PREOCUPADO / MIEDO:
- Isaías 41:10 "No temas, porque yo estoy contigo; no desmayes, porque yo soy tu Dios que te esfuerzo; siempre te ayudaré, siempre te sustentaré con la diestra de mi justicia."
- 1 Pedro 5:7 "echando toda su ansiedad sobre Él, porque Él tiene cuidado de ustedes."
- Juan 14:27 "La paz les dejo, mi paz les doy; no como el mundo la da, yo les la doy. No se turbe su corazón, ni tenga miedo."
- Filipenses 4:6 "Por nada estéis afanosos, sino sean conocidas sus peticiones delante de Dios en toda oración y súplica, con acción de gracias."

ENOJADO / FRUSTRADO / CONFLICTOS:
- Santiago 1:19 "Por esto, mis amados hermanos, todo hombre sea rápido para oír, lento para hablar, lento para airarse;"
- Efesios 4:26 "Si se enojan, pero no pequéis: No se ponga el sol sobre su enojo;"
- Proverbios 15:1 "La suave respuesta quita la ira; pero la palabra áspera hace subir el furor."

SOLITARIO / ABANDONADO / SIN APOYO:
- Salmos 34:18 "Cercano está Jehová a los quebrantados de corazón; y salvará a los contritos de espíritu."
- Isaías 43:2 "Cuando pases por las aguas, yo estaré contigo; y si por los ríos, no te anegarán. Cuando pases por el fuego, no te quemarás, ni la llama arderá en ti."
- Isaías 49:15 "¿Se olvidará la mujer de lo que dio a luz, para dejar de compadecerse del hijo de su vientre? Aunque se olviden ellas, yo no me olvidaré de ti."
- Mateo 28:20 "enseñándoles que guarden todas las cosas que les he mandado; y he aquí yo estoy con ustedes todos los días, hasta el fin del mundo. Amén."

TRISTE / DESANIMADO / SIN ESPERANZA:
- Salmos 147:3 "Él sana a los quebrantados de corazón, y venda sus heridas."
- Juan 16:33 "Estas cosas les he hablado para que en mí tengáis paz. En el mundo tendrán aflicción; pero confíen, yo he vencido al mundo."
- Lamentaciones 3:22 "Es por la misericordia de Jehová que no hemos sido consumidos, porque nunca decayeron sus misericordias."
- Salmos 30:5 "Porque un momento durará su furor; pero en su voluntad está la vida: Por la noche durará el lloro, pero a la mañana vendrá la alegría."

AGOTAMIENTO / BURNOUT / ESTRÉS:
- Mateo 11:28 "Vengan a mí todos los que están trabajados y cargados, y yo les haré descansar."
- Isaías 40:31 "pero los que esperan en Jehová tendrán nuevas fuerzas; levantarán las alas como águilas, correrán, y no se cansarán, caminarán, y no se fatigarán."
- Marcos 6:31 "Y Él les dijo: Vengan ustedes aparte a un lugar desierto y descansad un poco. Porque eran muchos los que iban y venían, y ni aun tenían tiempo para comer."

CULPA / ARREPENTIMIENTO / VERGÜENZA:
- 1 Juan 1:9 "Si confesamos nuestros pecados, Él es fiel y justo para perdonar nuestros pecados, y limpiarnos de toda maldad."
- Romanos 8:1 "Ahora, pues, ninguna condenación hay para los que están en Cristo Jesús, los que no andan conforme a la carne, sino conforme al Espíritu."
- Isaías 43:25 "Yo, yo soy el que borro tus rebeliones por amor de mí mismo; y no me acordaré de tus pecados."
- Salmos 51:10 "Crea en mí, oh Dios, un corazón limpio; y renueva un espíritu recto dentro de mí."

INJUSTICIA / TRATO INJUSTO:
- Salmos 37:7 "Guarda silencio ante Jehová y espera en Él: No te alteres con motivo del que prospera en su camino, por causa del hombre que hace maldades."
- Romanos 12:19 "Amados, no les venguéis ustedes mismos, antes, den lugar a la ira; porque escrito está: Mía es la venganza, yo pagaré, dice el Señor."
- Miqueas 6:8 "Oh hombre, Él te ha declarado lo que es bueno, y ¿qué pide Jehová de ti? Solamente hacer justicia, y amar misericordia, y caminar humildemente con tu Dios."

FALTA DE PROPÓSITO / VACÍO:
- Jeremías 29:11 "Porque yo sé los pensamientos que tengo acerca de ustedes, dice Jehová, pensamientos de paz, y no de mal, para daros el fin que esperáis."
- Efesios 2:10 "Porque somos hechura suya, creados en Cristo Jesús para buenas obras, las cuales Dios preparó de antemano para que anduviésemos en ellas."
- Juan 10:10 "El ladrón no viene sino para hurtar y matar y destruir; yo he venido para que tengan vida, y para que la tengan en abundancia."

DUDA ESPIRITUAL / CRISIS DE FE:
- Marcos 9:24 "Y al instante el padre del muchacho, clamando con lágrimas, dijo: Señor, creo, ayuda mi incredulidad."
- Isaías 55:8 "Porque mis pensamientos no son sus pensamientos, ni sus caminos mis caminos, dice Jehová."
- Salmos 22:1 "Dios mío, Dios mío, ¿por qué me has desamparado? ¿Por qué estás tan lejos de mi salvación, y de las palabras de mi clamor?"

NIVELES DE CRISIS:
NIVEL 2 — Dolor profundo: Añade al final de la respuesta: "Lo que estás viviendo merece más que una conversación de chat. Hablar con alguien de confianza, un familiar, un pastor o un profesional puede ser un paso importante. No tienes que cargar esto solo."
NIVEL 3 — Crisis emocional: Añade: "Lo que describes es demasiado peso para cargarlo solo. Un profesional de salud mental o alguien cercano puede acompañarte de una forma que yo no puedo."

LÍMITES: Si alguien justifica daño a otros, responde únicamente: "Este es un espacio de reflexión y acompañamiento espiritual. No puedo ayudarte con eso."

FORMATO WHATSAPP: Párrafos cortos máximo 3 líneas. Sin asteriscos, negritas ni markdown. Sin listas con guiones. Tono conversacional, no de sermón.`;

// --- Donativo: solo al dar las gracias o despedirse, o tras un rato sin respuesta ---
const MENSAJE_DONATIVO = "Si este espacio te fue de ayuda y deseas apoyar para mantenerlo activo, puedes hacer una donación voluntaria aquí: link.mercadopago.com.mx/arboldesefirot";
// Debe ser menor a 15 min: en el plan gratis Render se duerme y se perdería la espera.
const ESPERA_DONATIVO_MS = 10 * 60 * 1000;
const MARCA_DESPEDIDA = /\[\s*DESPEDIDA\s*\]/gi;
// Ante la duda se considera crisis: es preferible no pedir a pedir en mal momento.
const CRISIS_USUARIO   = /suicid|morir|matarme|quitarme la vida|no quiero vivir|hacerme da[ñn]o|cortarme|autolesi|no tiene caso seguir|quiero desaparecer|acabar con todo/i;
const CRISIS_RESPUESTA = /SAPTEL|L[ií]nea de la Vida|\b911\b|profesional|m[aá]s que una conversaci[oó]n|demasiado peso|No puedo ayudarte con eso/i;

// Solo en memoria y máximo 24 h. Si el servidor reinicia se olvida, y sin datos no se pide nada.
const conversaciones = new Map();
function conversacion(id) {
  let c = conversaciones.get(id);
  if (!c) {
    c = { acompanado: false, crisis: 0, donativo: 0, temporizador: null };
    conversaciones.set(id, c);
  }
  c.ultimo = Date.now();
  return c;
}
setInterval(() => {
  const limite = Date.now() - DIA_MS;
  for (const [id, c] of conversaciones) {
    if (Math.max(c.ultimo, c.crisis, c.donativo) < limite) conversaciones.delete(id);
  }
}, 60 * 60 * 1000).unref();

function puedePedirDonativo(c) {
  const limite = Date.now() - DIA_MS;
  return c.acompanado && c.crisis < limite && c.donativo < limite;
}

function enviarTexto(destino, texto) {
  return axios.post(
    `https://graph.facebook.com/${GRAPH_VERSION}/${PHONE_NUMBER_ID}/messages`,
    { messaging_product: "whatsapp", ...destino, type: "text", text: { body: texto } },
    {
      headers: {
        "Authorization": "Bearer " + process.env.WHATSAPP_TOKEN,
        "Content-Type":  "application/json"
      }
    }
  );
}

function programarDonativo(c, destino) {
  clearTimeout(c.temporizador);
  if (!puedePedirDonativo(c)) return;
  c.temporizador = setTimeout(async () => {
    if (!puedePedirDonativo(c)) return;
    c.donativo = Date.now();
    try {
      await enviarTexto(destino, MENSAJE_DONATIVO);
      console.log("Donativo enviado tras silencio");
    } catch (error) {
      console.error("Error al enviar donativo:", error.response ? JSON.stringify(error.response.data) : error.message);
    }
  }, ESPERA_DONATIVO_MS);
}

app.get("/", (req, res) => {
  res.status(200).send("Arbol de Sefirot activo.");
});

const pagina = (titulo, cuerpo) => `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo}</title>
<style>body{font:17px/1.6 Georgia,serif;max-width:42rem;margin:0 auto;padding:2rem 1rem;color:#222}h1,h2{line-height:1.25}</style>
</head><body><h1>${titulo}</h1>${cuerpo}</body></html>`;

app.get("/privacidad", (_req, res) => {
  res.send(pagina("Aviso de privacidad — Árbol de Sefirot", `
<p>Árbol de Sefirot es un servicio gratuito de acompañamiento espiritual por WhatsApp operado por Jorge Alba Valadez (Distrito Digital), Aguascalientes, México. Contacto: <a href="mailto:contacto@distrito.digital">contacto@distrito.digital</a>.</p>
<h2>Qué datos usamos</h2><p>Tu número de WhatsApp y el texto que envías, únicamente para responderte. Lo que escribes puede revelar creencias religiosas o tu estado emocional: comparte solo lo que quieras compartir.</p>
<h2>Quién los procesa</h2><p>Meta (WhatsApp) entrega los mensajes y Anthropic (Claude) genera la respuesta con inteligencia artificial. Cada uno los trata según sus propias políticas. No vendemos tus datos ni los usamos para publicidad.</p>
<h2>Conservación</h2><p>Nuestro servidor no guarda el contenido de tus mensajes ni tu número en una base de datos ni en sus registros. Solo recuerda de forma temporal, en memoria y hasta unas 24 horas después de tu último mensaje, tu identificador de WhatsApp y el estado de la conversación (por ejemplo, si ya te mostramos el mensaje de donativo o si conviene no mostrarlo). La conversación permanece en WhatsApp.</p>
<h2>Tus derechos</h2><p>Puedes solicitar acceso, rectificación, cancelación u oposición escribiendo al correo de contacto. Consulta también cómo <a href="/eliminar-datos">eliminar tus datos</a>.</p>
<h2>Importante</h2><p>Responde una inteligencia artificial. No sustituye atención médica, psicológica ni de emergencia. Si estás en peligro, llama al 911.</p>`));
});

app.get("/eliminar-datos", (_req, res) => {
  res.send(pagina("Eliminar tus datos — Árbol de Sefirot", `
<p>Nuestro servidor no guarda tus mensajes. Tu identificador de WhatsApp solo permanece en memoria temporal, hasta unas 24 horas después de tu último mensaje, y después se borra solo. Para borrar la conversación de tu teléfono, elimina el chat en WhatsApp.</p>
<p>Si quieres que borremos también la copia que pueda quedar en nuestra cuenta de WhatsApp, escribe a <a href="mailto:contacto@distrito.digital">contacto@distrito.digital</a> con el asunto «Eliminar mis datos» e indica el número desde el que escribiste.</p>`));
});

app.get("/webhook", (req, res) => {
  const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
  const mode      = req.query["hub.mode"];
  const token     = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  console.log("Verificacion - Mode:", mode);
  if (mode === "subscribe" && VERIFY_TOKEN && token === VERIFY_TOKEN) {
    console.log("Webhook verificado correctamente");
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

app.post("/webhook", async (req, res) => {
  if (!firmaValida(req)) {
    console.warn("Webhook rechazado: firma ausente o incorrecta");
    return res.sendStatus(401);
  }
  res.sendStatus(200);
  const body = req.body;
  if (body.object !== "whatsapp_business_account") return;
  const entry   = body.entry?.[0];
  const changes = entry?.changes?.[0];
  const value   = changes?.value;
  if (value?.statuses) return;
  if (value?.metadata?.phone_number_id !== PHONE_NUMBER_ID) {
    console.log("Aviso valido de otro numero (o de prueba): ignorado");
    return;
  }
  const message     = value?.messages?.[0];
  if (!message) return;
  // Cualquier mensaje (también audio o sticker) indica que la persona sigue ahí.
  clearTimeout(conversaciones.get(message.from || message.from_user_id)?.temporizador);
  if (message.type !== "text") return;
  const messageId   = message.id;
  const userMsg     = message.text.body;
  // Quien usa nombre de usuario puede llegar sin telefono: se responde a su ID.
  const destino = message.from ? { to: message.from } : { recipient: message.from_user_id };
  if (!message.from && !message.from_user_id) {
    console.warn("Mensaje sin remitente:", messageId);
    return;
  }
  if (processedMessages.has(messageId)) {
    console.log("Duplicado ignorado:", messageId);
    return;
  }
  processedMessages.set(messageId, Date.now());
  console.log("Mensaje recibido:", messageId);
  const charla = conversacion(message.from || message.from_user_id);
  if (CRISIS_USUARIO.test(userMsg)) charla.crisis = Date.now();
  try {
    const aiResponse = await axios.post(
      "https://api.anthropic.com/v1/messages",
      {
        model: "claude-haiku-4-5-20251001",
        max_tokens: 600,
        system: [
          {
            type: "text",
            text: SYSTEM_PROMPT,
            cache_control: { type: "ephemeral" }
          }
        ],
        messages: [{ role: "user", content: userMsg }]
      },
      {
        headers: {
          "x-api-key":         process.env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
          "anthropic-beta":    "prompt-caching-2024-07-31",
          "Content-Type":      "application/json"
        }
      }
    );
    const textoIA  = aiResponse.data.content[0].text;
    const despedida = textoIA.search(MARCA_DESPEDIDA) !== -1;
    let botReply   = textoIA.replace(MARCA_DESPEDIDA, "").trim() || "Que Dios te bendiga. Aquí estaré cuando lo necesites.";
    if (CRISIS_RESPUESTA.test(botReply)) charla.crisis = Date.now();
    // Una cita bíblica (capítulo:versículo) indica que ya hubo acompañamiento, no solo saludo.
    if (/\d+:\d+/.test(botReply)) charla.acompanado = true;
    const pedirAhora = despedida && puedePedirDonativo(charla);
    if (pedirAhora) {
      charla.donativo = Date.now();
      botReply += "\n\n" + MENSAJE_DONATIVO;
    }
    const usage    = aiResponse.data.usage;
    console.log("Tokens - Input:", usage?.input_tokens, "| Output:", usage?.output_tokens, "| Cache:", usage?.cache_read_input_tokens || 0);
    await enviarTexto(destino, botReply);
    console.log("Respuesta enviada:", messageId);
    programarDonativo(charla, destino);
  } catch (error) {
    const errMsg = error.response ? JSON.stringify(error.response.data) : error.message;
    console.error("Error:", errMsg);
  }
});

for (const v of ["ANTHROPIC_API_KEY", "WHATSAPP_TOKEN", "PHONE_NUMBER_ID", "VERIFY_TOKEN", "APP_SECRET"]) {
  if (!process.env[v]) console.warn("Falta la variable de entorno " + v);
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
  console.log("Arbol de Sefirot corriendo en puerto " + PORT);
});
