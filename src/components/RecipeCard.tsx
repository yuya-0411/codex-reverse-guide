import {
  difficultyLabels,
  freshnessLabels,
  getSurfaceLabel,
  riskLabels,
  statusLabels,
} from '../presentation/recipeLabels'
import { calculateRecipeFreshness } from '../freshness/contentFreshness.mjs'
import { createRecipeHash } from '../routing/hashRoute'
import type { SearchMatch } from '../search/searchRecipes'
import type { CodexRecipe } from '../types/recipe'

export function RecipeCard({
  recipe,
  categoryLabel,
  matches = [],
}: {
  recipe: CodexRecipe
  categoryLabel: string
  matches?: readonly SearchMatch[]
}) {
  const displayedMatches = matches.slice(0, 3)
  const freshness = calculateRecipeFreshness(recipe)
  const needsReview = freshness.status === 'stale' || freshness.status === 'unknown'

  return (
    <article className="recipe-card">
      <div className="recipe-card__topline">
        <span className="category-label">{categoryLabel}</span>
        <span className={`status-label status-label--${recipe.status}`}>
          情報の確度：{statusLabels[recipe.status]}
        </span>
      </div>

      <h3>{recipe.title}</h3>
      <p className="recipe-summary">{recipe.summary}</p>

      {displayedMatches.length > 0 && (
        <div className="search-match-summary">
          <p>一致した箇所</p>
          <ul>
            {displayedMatches.map((match) => (
              <li key={`${match.queryTerm}-${match.field}`}>
                <span>{match.fieldLabel}</span>
                <q>{match.matchedPhrase}</q>
                {match.viaSynonym && <small>類義語から一致</small>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <dl className="recipe-metadata">
        <div>
          <dt>難易度</dt>
          <dd>{difficultyLabels[recipe.difficulty]}</dd>
        </div>
        <div>
          <dt>危険度</dt>
          <dd>レベル：{riskLabels[recipe.riskLevel]}</dd>
        </div>
        <div className="recipe-metadata__wide">
          <dt>対応Codex環境</dt>
          <dd>{recipe.surfaces.map(getSurfaceLabel).join('，')}</dd>
        </div>
      </dl>

      <p className={`freshness-summary freshness--${freshness.status}`}>
        {needsReview && <span aria-hidden="true">⚠ </span>}
        <strong>情報の鮮度：{freshnessLabels[freshness.status]}</strong>
        <span>最終確認日：{freshness.oldestCheckedAt ?? '不明'}</span>
        {freshness.status === 'stale' && (
          <span className="sr-only">この情報は人間による再確認が必要です．</span>
        )}
      </p>

      <a
        className="details-button"
        href={createRecipeHash(recipe.id)}
        aria-label={`${recipe.title}の詳細を見る`}
      >
        詳しく見る
        <span aria-hidden="true">→</span>
      </a>
    </article>
  )
}
