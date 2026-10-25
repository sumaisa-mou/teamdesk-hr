import { usePage } from '@inertiajs/react';
import { CircleAlert, CircleCheck } from 'lucide-react';

type Flash = { success?: string | null; error?: string | null };

export function FlashMessages() {
    const { flash } = usePage<{ flash: Flash }>().props;

    if (!flash?.success && !flash?.error) {
        return null;
    }

    const isError = !!flash.error;

    return (
        <div
            role="status"
            className={`mx-4 mt-4 flex items-center gap-2 rounded-md border px-4 py-2 text-sm ${
                isError
                    ? 'border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200'
                    : 'border-green-300 bg-green-50 text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-200'
            }`}
        >
            {isError ? (
                <CircleAlert className="size-4" />
            ) : (
                <CircleCheck className="size-4" />
            )}
            {flash.error ?? flash.success}
        </div>
    );
}
