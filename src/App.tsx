import { useEffect, useMemo, useState } from 'react'
import { GuideGeneratorPage } from './components/GuideGeneratorPage'
import { NotFoundPage } from './components/NotFoundPage'
import { RecipeCard } from './components/RecipeCard'
import { RecipeDetailPage } from './components/RecipeDetailPage'
import { SearchFilterPanel } from './components/SearchFilterPanel'
import { categories, recipes } from './data'
import { getRelatedRecipes } from './recipes/getRelatedRecipes'
import {
  createGuideHash,
  createHomeHash,
  parseHashRoute,
} from './routing/hashRoute'
import {
  createEmptySearchFilterState,
  createSearchFilterOptions,
  filterRecipes,
  parseSearchFilterState,
  serializeSearchFilterState,
  type SearchFilterState,
} from './search/filterRecipes'

const popularKeywords = ['バグ', 'README', 'Webアプリ', 'GitHub Pages'] as const
const searchFilterOptions = createSearchFilterOptions(
  recipes,
  categories.map((category) => category.id),
)

function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <a className="brand" href="#/" aria-label="Codex逆引きナビのトップへ">
          <span className="brand-mark" aria-hidden="true">C</span>
          <span>Codex逆引きナビ</span>
        </a>
        <div className="header-actions">
          <a className="header-guide-link" href={createGuideHash()}>
            手順書を作成
          </a>
          <span className="status-badge">第1版を開発中</span>
        </div>
      </div>
    </header>
  )
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div>
          <p className="footer-title">Codex逆引きナビ</p>
          <p>目的から，Codexの使い方を探すための日本語ガイドです．</p>
        </div>
        <p>情報の確度，出典，最終確認日を確かめて利用してください．</p>
      </div>
    </footer>
  )
}

function HomePage({
  filterState,
  onFilterStateChange,
}: {
  filterState: SearchFilterState
  onFilterStateChange: (
    filterState: SearchFilterState,
    historyMode?: 'push' | 'replace',
  ) => void
}) {
  const categoryLabels = useMemo(
    () => new Map(categories.map((category) => [category.id, category.label])),
    [],
  )

  const filteredRecipes = useMemo(
    () => filterRecipes(recipes, filterState),
    [filterState],
  )

  return (
    <main id="main-content" tabIndex={-1}>
      <section className="hero" aria-labelledby="hero-title">
        <div className="container hero-inner">
          <p className="eyebrow">目的から探す，日本語Codexガイド</p>
          <h1 id="hero-title">Codex逆引きナビ</h1>
          <p className="hero-description">
            やりたいことや困りごとから，Codexへ依頼する際の手順，注意事項，サンプルプロンプトを探せます．
          </p>

          <div className="search-panel" role="search">
            <label htmlFor="recipe-search">何をしたいですか？</label>
            <div className="search-input-row">
              <span className="search-icon" aria-hidden="true">⌕</span>
              <input
                id="recipe-search"
                type="search"
                value={filterState.query}
                placeholder="例：バグを修正したい"
                autoComplete="off"
                onChange={(event) =>
                  onFilterStateChange({
                    ...filterState,
                    query: event.target.value,
                  }, 'replace')
                }
              />
              {filterState.query !== '' && (
                <button
                  type="button"
                  onClick={() =>
                    onFilterStateChange({ ...filterState, query: '' }, 'push')
                  }
                >
                  入力を消去
                </button>
              )}
            </div>
            <p className="search-help">複数の語は空白で区切って入力できます．</p>
          </div>

          <div className="popular-keywords" aria-labelledby="popular-title">
            <h2 id="popular-title">人気キーワード</h2>
            <div className="keyword-list">
              {popularKeywords.map((keyword) => (
                <button
                  key={keyword}
                  type="button"
                  onClick={() =>
                    onFilterStateChange(
                      { ...filterState, query: keyword },
                      'push',
                    )
                  }
                >
                  {keyword}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="filter-section" aria-labelledby="filter-title">
        <div className="container">
          <SearchFilterPanel
            filterState={filterState}
            filterOptions={searchFilterOptions}
            categories={categories}
            onChange={onFilterStateChange}
            onClear={() =>
              onFilterStateChange(createEmptySearchFilterState())
            }
          />
        </div>
      </section>

      <section className="results-section" aria-labelledby="results-title">
        <div className="container">
          <div className="results-heading">
            <div>
              <p className="eyebrow">検索結果</p>
              <h2 id="results-title">目的に合う項目</h2>
            </div>
            <p className="result-count" aria-live="polite">
              <strong>{filteredRecipes.length}</strong>件見つかりました
            </p>
          </div>

          {filteredRecipes.length > 0 ? (
            <div className="recipe-grid">
              {filteredRecipes.map((recipe) => (
                <RecipeCard
                  key={recipe.id}
                  recipe={recipe}
                  categoryLabel={categoryLabels.get(recipe.category) ?? recipe.category}
                />
              ))}
            </div>
          ) : (
            <div className="empty-state" role="status">
              <span aria-hidden="true">0件</span>
              <h3>該当する項目がありませんでした</h3>
              <p>言葉を短くする，別の表現を試す，またはカテゴリを解除してください．</p>
              <button
                type="button"
                onClick={() =>
                  onFilterStateChange(createEmptySearchFilterState())
                }
              >
                条件をすべて解除する
              </button>
            </div>
          )}
        </div>
      </section>
    </main>
  )
}

function App() {
  const [route, setRoute] = useState(() => parseHashRoute(window.location.hash))
  const [searchFilterState, setSearchFilterState] = useState(() =>
    route.page === 'home'
      ? parseSearchFilterState(route.search, searchFilterOptions)
      : createEmptySearchFilterState(),
  )

  const selectedRecipe =
    route.page === 'recipe'
      ? recipes.find((recipe) => recipe.id === route.recipeId)
      : undefined

  const relatedRecipes = useMemo(
    () => selectedRecipe ? getRelatedRecipes(selectedRecipe, recipes) : [],
    [selectedRecipe],
  )

  useEffect(() => {
    const handleHashChange = () => {
      const nextRoute = parseHashRoute(window.location.hash)
      setRoute(nextRoute)
      if (nextRoute.page === 'home') {
        setSearchFilterState(
          parseSearchFilterState(nextRoute.search, searchFilterOptions),
        )
      }
      window.scrollTo({ top: 0, behavior: 'auto' })
      window.requestAnimationFrame(() => {
        document.querySelector<HTMLElement>('#main-content')?.focus()
      })
    }

    window.addEventListener('hashchange', handleHashChange)
    window.addEventListener('popstate', handleHashChange)
    return () => {
      window.removeEventListener('hashchange', handleHashChange)
      window.removeEventListener('popstate', handleHashChange)
    }
  }, [])

  useEffect(() => {
    document.title = selectedRecipe
      ? `${selectedRecipe.title}｜Codex逆引きナビ`
      : route.page === 'home'
        ? 'Codex逆引きナビ'
        : route.page === 'guide'
          ? 'Codex作業手順書を作成する｜Codex逆引きナビ'
        : 'ページが見つかりません｜Codex逆引きナビ'
  }, [route.page, selectedRecipe])

  const updateSearchFilterState = (
    nextState: SearchFilterState,
    historyMode: 'push' | 'replace' = 'push',
  ) => {
    const search = serializeSearchFilterState(nextState)
    const nextHash = createHomeHash(search)
    setSearchFilterState(nextState)
    setRoute({ page: 'home', search })
    if (window.location.hash !== nextHash) {
      if (historyMode === 'push') {
        window.history.pushState(null, '', nextHash)
      } else {
        window.history.replaceState(null, '', nextHash)
      }
    }
  }

  let pageContent
  if (route.page === 'home') {
    pageContent = (
      <HomePage
        filterState={searchFilterState}
        onFilterStateChange={updateSearchFilterState}
      />
    )
  } else if (route.page === 'recipe' && selectedRecipe) {
    const categoryLabel =
      categories.find((category) => category.id === selectedRecipe.category)?.label ??
      selectedRecipe.category

    pageContent = (
      <RecipeDetailPage
        key={selectedRecipe.id}
        recipe={selectedRecipe}
        categoryLabel={categoryLabel}
        relatedRecipes={relatedRecipes}
      />
    )
  } else if (route.page === 'guide') {
    const initialRecipeId = route.recipeId ?? recipes[0]?.id
    const hasRecipe = recipes.some((recipe) => recipe.id === initialRecipeId)

    pageContent = initialRecipeId && hasRecipe ? (
      <GuideGeneratorPage
        key={initialRecipeId}
        recipeList={recipes}
        initialRecipeId={initialRecipeId}
      />
    ) : (
      <NotFoundPage />
    )
  } else {
    pageContent = <NotFoundPage />
  }

  return (
    <div className="site-shell">
      <SiteHeader />
      {pageContent}
      <SiteFooter />
    </div>
  )
}

export default App
