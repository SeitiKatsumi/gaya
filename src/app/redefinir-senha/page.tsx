'use client';
import Link from 'next/link';

export default function NewPassword() {
  return <main className="login-panel"><form className="login-form" action="/api/auth/redefinir-senha" method="post" onSubmit={event=>{
    const form=event.currentTarget;
    const password=form.elements.namedItem('password') as HTMLInputElement;
    const confirmation=form.elements.namedItem('confirmation') as HTMLInputElement;
    confirmation.setCustomValidity(password.value!==confirmation.value?'As senhas precisam ser iguais.':'');
    password.setCustomValidity(new TextEncoder().encode(password.value).length>72?'Use uma senha de até 72 bytes.':'');
    if(!form.reportValidity()){event.preventDefault();return;}
    (form.elements.namedItem('token') as HTMLInputElement).value=window.location.hash.slice(1);
  }} onInput={event=>{
    const input=event.target as HTMLInputElement;
    input.setCustomValidity('');
    (event.currentTarget.elements.namedItem('confirmation') as HTMLInputElement).setCustomValidity('');
  }}>
    <h1>Definir nova senha</h1><p>Use pelo menos oito caracteres, com uma letra e um número.</p>
    <input type="hidden" name="token"/>
    <div className="field"><label htmlFor="new-password">Nova senha</label><input required id="new-password" name="password" type="password" minLength={8} maxLength={72} pattern="(?=.*[A-Za-z])(?=.*[0-9]).{8,}" autoComplete="new-password"/></div>
    <div className="field"><label htmlFor="confirm-password">Confirme a nova senha</label><input required id="confirm-password" name="confirmation" type="password" autoComplete="new-password"/></div>
    <button className="btn btn-primary">Salvar nova senha</button><p><Link href="/login">Voltar ao login</Link></p>
  </form></main>;
}
