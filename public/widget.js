/*
 * El chat de nuevo-crm para cualquier web. Se pega antes de </body>:
 *   <script src="https://TU-CRM/widget.js" data-clave="CLAVE-DE-TU-EMPRESA" data-empresa="Tu empresa" async></script>
 * Crea un iframe abajo a la derecha; el chat vive adentro, así no choca con el CSS de la web.
 */
(function () {
    var script = document.currentScript;
    if (!script || window.__nuevoCrmWidget) return;
    window.__nuevoCrmWidget = true;

    var origen = new URL(script.src).origin;
    var empresa = script.getAttribute('data-empresa') || document.title || '';
    var clave = script.getAttribute('data-clave') || '';
    var CERRADO = { width: '96px', height: '96px' };
    var ABIERTO = { width: 'min(460px, 100vw)', height: 'min(700px, 100dvh)' };

    var marco = document.createElement('iframe');
    marco.src = origen + '/widget/marco?clave=' + encodeURIComponent(clave) + '&empresa=' + encodeURIComponent(empresa);
    marco.title = 'Chat';
    marco.setAttribute('allowtransparency', 'true');
    var estilo = {
        position: 'fixed',
        right: '0',
        bottom: '0',
        border: '0',
        background: 'transparent',
        colorScheme: 'light',
        zIndex: '2147483000',
    };
    Object.assign(marco.style, estilo, CERRADO);

    window.addEventListener('message', function (e) {
        if (e.origin !== origen || e.source !== marco.contentWindow) return;
        if (!e.data || e.data.tipo !== 'nuevo-crm:widget') return;
        Object.assign(marco.style, e.data.abierto ? ABIERTO : CERRADO);
    });

    (document.body || document.documentElement).appendChild(marco);
})();
