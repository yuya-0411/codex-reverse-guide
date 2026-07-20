import {
  difficultyLabels,
  getSurfaceLabel,
  riskLabels,
  statusLabels,
} from '../presentation/recipeLabels'
import { createRecipeHash } from '../routing/hashRoute'
import type { CodexRecipe } from '../types/recipe'

export function RecipeCard({
  recipe,
  categoryLabel,
}: {
  recipe: CodexRecipe
  categoryLabel: string
}) {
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
