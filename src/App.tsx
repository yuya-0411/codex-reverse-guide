const plannedFeatures = [
  {
    title: '目的から探す',
    description:
      'やりたいことや困りごとを起点に，必要なCodex情報へたどり着けるようにします．',
  },
  {
    title: '根拠を確かめる',
    description:
      '公式情報，検証済み情報，一般例，構想例を区別し，出典と確認日を示します．',
  },
  {
    title: '手順にまとめる',
    description:
      '選んだ内容をテンプレートへ反映し，再利用できる手順書として保存できるようにします．',
  },
] as const

function App() {
  return (
    <div className="site-shell">
      <header className="site-header">
        <div className="container header-inner">
          <a className="brand" href="#top" aria-label="Codex逆引きナビのトップへ">
            <span className="brand-mark" aria-hidden="true">
              C
            </span>
            <span>Codex逆引きナビ</span>
          </a>
          <span className="status-badge">準備中</span>
        </div>
      </header>

      <main id="top">
        <section className="hero" aria-labelledby="hero-title">
          <div className="container hero-inner">
            <p className="eyebrow">目的から使い方へ</p>
            <h1 id="hero-title">
              Codexの使い方を，
              <span>やりたいことから探す．</span>
            </h1>
            <p className="hero-description">
              Codex逆引きナビは，機能名を知らなくても，目的や困りごとから必要な情報へたどり着ける日本語ガイドです．
            </p>
            <div className="notice" role="status">
              <span className="notice-dot" aria-hidden="true" />
              <p>
                現在，公開に向けて準備中です．検索機能とコンテンツは今後追加します．
              </p>
            </div>
          </div>
        </section>

        <section className="overview" aria-labelledby="overview-title">
          <div className="container">
            <div className="section-heading">
              <p className="eyebrow">このナビでできること</p>
              <h2 id="overview-title">迷わず，確かめながら進める．</h2>
            </div>
            <div className="feature-grid">
              {plannedFeatures.map((feature, index) => (
                <article className="feature-card" key={feature.title}>
                  <span className="feature-number" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <p>Codex逆引きナビ</p>
          <p>正確さと再現性を大切にした，日本語のガイドを目指します．</p>
        </div>
      </footer>
    </div>
  )
}

export default App
