export function DeleteVisitReportForm({id,label,visit}:{id:string;label:string;visit:string}){
  return <details>
    <summary className="btn btn-danger">{label}</summary>
    <form method="post" action={`/api/received-reports/${id}/delete`}>
      <p>Excluir permanentemente o relatório de {visit}, suas respostas, planos e arquivos?</p>
      <input type="hidden" name="confirmar" value={id}/>
      <button className="btn btn-danger" type="submit">Confirmar exclusão</button>
      <a className="btn btn-ghost" href="/relatorios">Cancelar</a>
    </form>
  </details>;
}
