export function NotFoundPage() {
  return (
    <main className="not-found-page" id="main-content" tabIndex={-1}>
      <div className="container">
        <p className="not-found-code">404</p>
        <h1>逆引き項目が見つかりません</h1>
        <p>URLが正しくないか，項目が削除された可能性があります．</p>
        <a href="#/">一覧へ戻る</a>
      </div>
    </main>
  )
}
