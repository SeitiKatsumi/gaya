import Link from 'next/link';
import {recoveryMailConfig} from '@/lib/recovery-mail';

export const dynamic='force-dynamic';
export default async function RecoverPassword({searchParams}:{searchParams:Promise<{solicitada?:string;erro?:string}>}) {
  const query=await searchParams;
  const available=Boolean(recoveryMailConfig());
  return <main className="login-panel"><section className="login-form">
    <h1>Recuperar senha</h1>
    {!available?<p className="notice">A recuperação por e-mail está indisponível. Solicite uma nova senha ao administrador da sua empresa.</p>:
      query.solicitada?<p role="status" className="notice">Se o e-mail estiver associado a uma conta ativa, você receberá um link para redefinir a senha. Confira também a pasta de spam.</p>:
      <form action="/api/auth/recuperar-senha" method="post">
        {query.erro&&<p className="error">Esse link é inválido ou expirou. Solicite um novo link abaixo.</p>}
        <p>Informe seu e-mail de acesso para receber o link de redefinição.</p>
        <div className="field"><label htmlFor="recovery-email">E-mail de acesso</label><input required id="recovery-email" name="email" type="email" autoComplete="email" maxLength={254}/></div>
        <button className="btn btn-primary">Enviar link</button>
      </form>}
    <p><Link href="/login">Voltar ao login</Link></p>
  </section></main>;
}
