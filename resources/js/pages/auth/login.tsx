import { Head, useForm } from '@inertiajs/react';
import type { FormEvent, ReactNode } from 'react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import AuthSplitLayout from '@/layouts/auth/auth-split-layout';

import { store } from '@/routes/login';

type Props = {
    status?: string;
};

export default function Login({ status }: Props) {
    const { data, setData, post, processing, errors, reset } = useForm({
        username: '',
        password: '',
        remember: false,
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        post(store.url(), {
            onFinish: () => reset('password'),
        });
    };

    return (
        <>
            <Head title="Masuk" />

            {status && (
                <div className="mb-6 rounded-md bg-green-50 px-4 py-2 text-center text-sm font-medium text-green-600 dark:bg-green-950/40 dark:text-green-400">
                    {status}
                </div>
            )}

            <form onSubmit={submit} className="flex flex-col gap-3">
                <div className="space-y-1.5">
                    <Label htmlFor="username" className="sr-only">
                        Username / No. WhatsApp
                    </Label>
                    <Input
                        id="username"
                        type="text"
                        name="username"
                        value={data.username}
                        onChange={(e) => setData('username', e.target.value)}
                        required
                        autoFocus
                        tabIndex={1}
                        placeholder="Username atau nomor WhatsApp"
                        className="h-11"
                    />
                    <InputError message={errors.username} />
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="password" className="sr-only">
                        Kata Sandi
                    </Label>
                    <PasswordInput
                        id="password"
                        name="password"
                        value={data.password}
                        onChange={(e) => setData('password', e.target.value)}
                        required
                        tabIndex={2}
                        autoComplete="current-password"
                        placeholder="Kata sandi"
                        className="h-11"
                    />
                    <InputError message={errors.password} />
                </div>

                <div className="flex items-center space-x-2 py-1">
                    <Checkbox
                        id="remember"
                        name="remember"
                        checked={data.remember}
                        onCheckedChange={(checked) =>
                            setData('remember', !!checked)
                        }
                        tabIndex={3}
                    />
                    <Label
                        htmlFor="remember"
                        className="text-sm font-normal text-muted-foreground"
                    >
                        Ingat saya
                    </Label>
                </div>

                <Button
                    type="submit"
                    className="h-11 w-full"
                    tabIndex={4}
                    disabled={processing}
                    data-test="login-button"
                >
                    {processing && <Spinner />}
                    Masuk
                </Button>
            </form>
        </>
    );
}

Login.layout = (page: ReactNode) => (
    <AuthSplitLayout title="Masuk ke Shosha Mart">{page}</AuthSplitLayout>
);
