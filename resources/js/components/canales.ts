import {
    BubbleChatIcon,
    Call02Icon,
    DashboardSquare01Icon,
    DiscordIcon,
    Facebook01Icon,
    InstagramIcon,
    Mail01Icon,
    MicrosoftIcon,
    SlackIcon,
    SmartPhone01Icon,
    TelegramIcon,
    WhatsappIcon,
} from '@/lib/iconos';
import { type IconSvgElement } from '@hugeicons/react';

export type CanalAjuste = {
    slug: string;
    nombre: string;
    icono: IconSvgElement;
    /** Qué hace, en una línea. */
    descripcion: string;
    /** Lo que hace falta para conectarlo (los que todavía no funcionan). */
    requisitos: string[];
    /** Los populares van arriba, en su propia fila. */
    popular?: boolean;
    /** El color del ícono (tokens semánticos). */
    tono: string;
    /** El logo de la marca (de svgl.app, en public/image/canales). Los canales genéricos usan `icono`. */
    logo?: string;
};

/** Lo que llega del servidor por cada canal. */
export type EstadoCanal = { slug: string; activo: boolean; conversaciones: number };

export const TODOS_LOS_CANALES: { slug: string; nombre: string; icono: IconSvgElement; logo?: string } = {
    slug: '',
    nombre: 'Todos los canales',
    icono: DashboardSquare01Icon,
};

/** Los canales de Ajustes, en el orden del menú (el mismo que CanalesController::SLUGS). */
export const CANALES_AJUSTES: CanalAjuste[] = [
    {
        slug: 'chat-en-vivo',
        nombre: 'Chat en vivo',
        icono: BubbleChatIcon,
        descripcion: 'Una burbuja de chat en tu web. Lo que escriben tus visitantes llega a la bandeja al tiro.',
        requisitos: [],
        tono: 'bg-primary/10 text-primary',
        popular: true,
    },
    {
        slug: 'correo',
        nombre: 'Correo electrónico',
        icono: Mail01Icon,
        descripcion: 'Los correos a tu casilla de soporte entran como conversaciones y las respuestas salen desde ella.',
        requisitos: [
            'Una casilla de soporte (por ejemplo, hola@tuempresa.cl).',
            'Reenviar sus correos a la dirección que te da nuevo-crm.',
            'Verificar tu dominio para que las respuestas no caigan en spam.',
        ],
        tono: 'bg-danger/10 text-danger',
        popular: true,
    },
    {
        slug: 'telefono',
        nombre: 'Teléfono',
        icono: Call02Icon,
        descripcion: 'Llamadas entrantes y salientes desde la conversación, con el registro de cada una.',
        requisitos: ['Un número de teléfono virtual (por ejemplo, de Twilio).', 'Elegir quiénes del equipo contestan.'],
        tono: 'bg-success/10 text-success',
        popular: true,
    },
    {
        slug: 'whatsapp',
        logo: '/image/canales/whatsapp.svg',
        nombre: 'WhatsApp',
        icono: WhatsappIcon,
        descripcion: 'Los mensajes a tu número de WhatsApp Business llegan a la bandeja y tus respuestas salen por WhatsApp.',
        requisitos: [
            'Una cuenta de Meta Business verificada.',
            'Un número que no esté en la app de WhatsApp (o uno de prueba de Meta).',
            'Las plantillas aprobadas por Meta para escribir primero o pasadas las 24 horas.',
        ],
        tono: 'bg-success/10 text-success',
    },
    {
        slug: 'slack',
        logo: '/image/canales/slack.svg',
        nombre: 'Slack',
        icono: SlackIcon,
        descripcion: 'Avisos de conversaciones nuevas en un canal de Slack y respuestas desde el hilo.',
        requisitos: ['Permiso para instalar apps en tu espacio de Slack.', 'Elegir el canal donde llegan los avisos.'],
        tono: 'bg-danger/10 text-danger',
    },
    {
        slug: 'discord',
        logo: '/image/canales/discord.svg',
        nombre: 'Discord',
        icono: DiscordIcon,
        descripcion: 'Los mensajes directos a tu bot de Discord llegan a la bandeja.',
        requisitos: ['Un servidor de Discord donde seas administrador.', 'Crear un bot en el portal de desarrolladores de Discord.'],
        tono: 'bg-purple/10 text-purple',
    },
    {
        slug: 'telegram',
        logo: '/image/canales/telegram.svg',
        nombre: 'Telegram',
        icono: TelegramIcon,
        descripcion: 'Los mensajes a tu bot de Telegram llegan a la bandeja y las respuestas salen por el bot.',
        requisitos: ['Crear un bot con @BotFather y copiar su token.'],
        tono: 'bg-info/10 text-info',
    },
    {
        slug: 'teams',
        logo: '/image/canales/teams.svg',
        nombre: 'Microsoft Teams',
        icono: MicrosoftIcon,
        descripcion: 'Atiende a clientes que usan Teams y recibe avisos de conversaciones en tu equipo.',
        requisitos: ['Una cuenta de Microsoft 365 con permiso de administrador.', 'Registrar la app en Azure.'],
        tono: 'bg-purple/10 text-purple',
    },
    {
        slug: 'instagram',
        logo: '/image/canales/instagram.svg',
        nombre: 'Instagram',
        icono: InstagramIcon,
        descripcion: 'Los mensajes directos y las respuestas a tus historias, junto al resto de las conversaciones.',
        requisitos: ['Una cuenta de Instagram profesional enlazada a una página de Facebook.', 'Permiso de administrador en las dos.'],
        tono: 'bg-purple/10 text-purple',
    },
    {
        slug: 'facebook',
        logo: '/image/canales/facebook.svg',
        nombre: 'Facebook',
        icono: Facebook01Icon,
        descripcion: 'Responde los mensajes de Messenger de tu página desde la bandeja compartida.',
        requisitos: ['Una página de Facebook donde seas administrador.'],
        tono: 'bg-info/10 text-info',
    },
    {
        slug: 'sms',
        nombre: 'SMS',
        icono: SmartPhone01Icon,
        descripcion: 'Mensajes de texto a un número tuyo, en la misma bandeja que el resto.',
        requisitos: ['Un número que reciba SMS (por ejemplo, de Twilio).'],
        tono: 'bg-warning/10 text-warning',
    },
];

/** El mismo orden que CanalesController::SLUGS. */
const ORDEN = ['chat-en-vivo', 'correo', 'telefono', 'whatsapp', 'instagram', 'facebook', 'sms', 'slack', 'discord', 'telegram', 'teams'];
CANALES_AJUSTES.sort((a, b) => ORDEN.indexOf(a.slug) - ORDEN.indexOf(b.slug));

export const canalAjuste = (slug: string) => CANALES_AJUSTES.find((c) => c.slug === slug);
