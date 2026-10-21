# Guía: cuentas de Twilio y ngrok para el WhatsApp de MarketFlow

Tiempo estimado: 15 minutos. Las dos cuentas son gratis y no piden tarjeta.

**Para qué sirve cada una**
- **Twilio** conecta WhatsApp con el sistema.
- **ngrok** le da a la compu donde corre el sistema una dirección pública, para que Twilio pueda llegar a ella.

Al terminar, pasale a quien corre el sistema **por privado** (no por el grupo) los 4 datos de la sección final.

---

## 1. Twilio

1. Entrá a https://www.twilio.com/try-twilio y creá la cuenta. Verifica el email y un número de celular.
2. Si al entrar te hace preguntas, respondé:
   - qué vas a construir: *WhatsApp*;
   - con qué lenguaje: *No code / Other*.
3. En el menú de la izquierda andá a **Messaging → Try it out → Send a WhatsApp message**. Si no aparece, buscá "WhatsApp sandbox" en el buscador de arriba.
4. La página muestra el número del sandbox **+1 415 523 8886** y un código del estilo **`join palabra-palabra`**.
   - Desde tu WhatsApp, mandale ese mensaje exacto a ese número. Twilio te va a contestar que quedaste conectada.
   - Cada celular que quiera probar el bot tiene que mandar ese mismo `join` una vez: el de cada persona del equipo que lo vaya a probar.
   - **Anotá el código `join ...`.**
5. Andá al inicio de la consola (**Account Dashboard**). En **Account Info** están:
   - **Account SID**, que empieza con `AC...`;
   - **Auth Token**, que se ve al tocar *Show*.

   **Anotá los dos.**

## 2. ngrok

1. Entrá a https://dashboard.ngrok.com/signup y creá la cuenta (podés entrar con Google).
2. En **Getting Started → Your Authtoken**, copiá el token. **Anotalo.**
3. En **Universal Gateway → Domains** (o *Domains*), tocá **New Domain / Create Domain**. Te asigna gratis un dominio fijo, del estilo `algo-algo-1234.ngrok-free.app`. **Anotalo.**

## 3. Qué pasarle a quien corre el sistema (por privado)

| Dato | Ejemplo de formato |
|---|---|
| Account SID de Twilio | `AC0123...` |
| Auth Token de Twilio | 32 letras y números |
| Código del sandbox | `join palabra-palabra` |
| Authtoken de ngrok + dominio | `2abc...` y `algo-1234.ngrok-free.app` |

Con eso se termina la configuración en la compu donde corre el sistema. No hace falta que instales nada.

> El Auth Token de Twilio y el authtoken de ngrok son contraseñas. No los pegues en el grupo, en el informe ni en GitHub.
