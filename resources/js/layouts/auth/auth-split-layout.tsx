import { Link } from '@inertiajs/react';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

export default function AuthSplitLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    return (
        <div className="flex min-h-svh flex-col bg-background lg:h-svh">
            <div className="grid flex-1 lg:min-h-0 lg:grid-cols-[1fr_480px]">
                <div className="relative hidden min-h-0 flex-col bg-muted p-10 lg:flex lg:border-r">
                    <Link href={home()} className="relative z-10 flex items-center">
                        <div className="flex h-22 w-22 items-center justify-center">
                            <img
                                src="/logo.png"
                                alt="Logo"
                                className="h-full w-full object-contain"
                            />
                        </div>
                    </Link>

                    <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center gap-10 pb-10">
                        <h1 className="max-w-3xl text-center text-4xl leading-tight font-medium text-balance text-foreground xl:text-5xl">
                         Kelola pesanan dan stok toko Anda dalam satu tempat.
                        </h1>

                        <div className="min-h-0 w-full max-w-md flex-1 overflow-hidden rounded-2xl border bg-background/50">
                            <img
                                src="/mart.webp"
                                alt=""
                                className="size-full object-cover"
                            />
                        </div>
                    </div>
                </div>

                <div className="flex flex-col items-center justify-center gap-8 overflow-y-auto p-6 md:p-10">
                    <Link
                        href={home()}
                        className="flex items-center justify-center lg:hidden"
                    >
                        <div className="flex h-22 w-22 items-center justify-center">
                            <img
                                src="/logo.png"
                                alt="Logo"
                                className="h-full w-full object-contain"
                            />
                        </div>
                    </Link>

                    <div className="w-full max-w-[350px]">
                        {(title || description) && (
                            <div className="mb-6">
                                {title && (
                                    <h2 className="text-base font-semibold">
                                        {title}
                                    </h2>
                                )}
                                {description && (
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        {description}
                                    </p>
                                )}
                            </div>
                        )}

                        {children}
                    </div>
                </div>
            </div>

            <footer className="border-t py-5 text-center text-xs text-muted-foreground">
                © {new Date().getFullYear()} Shosha Mart
            </footer>
        </div>
    );
}
