import * as K from 'kubai-icons-react/line';
import { type ComponentProps } from 'react';

/**
 * Los íconos de Conocimiento: los mismos de wasin-lite (Kubai Icons, trazo), para que la pantalla quede igual.
 * Hanami (clean/v2) deja todo svg en 16 px; el tamaño va en línea para que mande `size`.
 */
type Props = ComponentProps<typeof K.FolderIcon>;

function conTamano(Icono: (p: Props) => React.ReactNode) {
    function Con(props: Props) {
        const lado = props.size ?? 24;
        return <Icono {...props} style={{ width: lado, height: lado, ...props.style }} />;
    }
    return Con;
}

export const ArrowLeftIcon = conTamano(K.ArrowLeftIcon);
export const ArrowRightIcon = conTamano(K.ArrowRightIcon);
export const BookOpenIcon = conTamano(K.BookOpenIcon);
export const CheckIcon = conTamano(K.CheckIcon);
export const ChevronDownIcon = conTamano(K.ChevronDownIcon);
export const ChevronLeftIcon = conTamano(K.ChevronLeftIcon);
export const ChevronRightIcon = conTamano(K.ChevronRightIcon);
export const CloudUploadIcon = conTamano(K.CloudUploadIcon);
export const DownloadIcon = conTamano(K.DownloadIcon);
export const ExternalLinkIcon = conTamano(K.ExternalLinkIcon);
export const FileIcon = conTamano(K.FileIcon);
export const FileTextIcon = conTamano(K.FileTextIcon);
export const FolderIcon = conTamano(K.FolderIcon);
export const FolderInputIcon = conTamano(K.FolderInputIcon);
export const FolderOpenIcon = conTamano(K.FolderOpenIcon);
export const FolderPlusIcon = conTamano(K.FolderPlusIcon);
export const GlobeIcon = conTamano(K.GlobeIcon);
export const LayoutDashboardIcon = conTamano(K.LayoutDashboardIcon);
export const LoaderCircleIcon = conTamano(K.LoaderCircleIcon);
export const MoreHorizontalIcon = conTamano(K.MoreHorizontalIcon);
export const NotebookPenIcon = conTamano(K.NotebookPenIcon);
export const PencilIcon = conTamano(K.PencilIcon);
export const PlusIcon = conTamano(K.PlusIcon);
export const RotateCwIcon = conTamano(K.RotateCwIcon);
export const SearchIcon = conTamano(K.SearchIcon);
export const TrashIcon = conTamano(K.TrashIcon);
export const UploadIcon = conTamano(K.UploadIcon);
export const XIcon = conTamano(K.XIcon);
