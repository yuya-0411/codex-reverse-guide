import { useState } from 'react'
import {
  difficultyLabels,
  freshnessLabels,
  getSurfaceLabel,
  riskLabels,
  statusLabels,
} from '../presentation/recipeLabels'
import type {
  SearchFilterOptions,
  SearchFilterState,
} from '../search/filterRecipes'
import type { Category } from '../types/recipe'

interface FilterOption {
  value: string
  label: string
}

function toggleValue(values: readonly string[], value: string): string[] {
  return values.includes(value)
    ? values.filter((currentValue) => currentValue !== value)
    : [...values, value]
}

function FilterGroup({
  title,
  options,
  selectedValues,
  onToggle,
}: {
  title: string
  options: readonly FilterOption[]
  selectedValues: readonly string[]
  onToggle: (value: string) => void
}) {
  return (
    <fieldset className="filter-group">
      <legend>{title}</legend>
      <div className="filter-options">
        {options.map((option) => (
          <label key={option.value}>
            <input
              type="checkbox"
              checked={selectedValues.includes(option.value)}
              onChange={() => onToggle(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function SearchFilterPanel({
  filterState,
  filterOptions,
  categories,
  onChange,
  onClear,
}: {
  filterState: SearchFilterState
  filterOptions: SearchFilterOptions
  categories: readonly Category[]
  onChange: (nextState: SearchFilterState) => void
  onClear: () => void
}) {
  const [isOpen, setIsOpen] = useState(() =>
    window.matchMedia('(min-width: 721px)').matches,
  )

  const categoryLabels = new Map(
    categories.map((category) => [category.id, category.label]),
  )
  const activeFilterCount =
    (filterState.query.trim() === '' ? 0 : 1) +
    filterState.categories.length +
    filterState.difficulties.length +
    filterState.riskLevels.length +
    filterState.statuses.length +
    filterState.surfaces.length +
    filterState.outputs.length
    + filterState.freshnesses.length

  const categoryOptions = filterOptions.categories.map((categoryId) => ({
    value: categoryId,
    label: categoryLabels.get(categoryId) ?? categoryId,
  }))
  const selectedConditions = [
    ...(filterState.query.trim() === ''
      ? []
      : [{
          key: 'query',
          label: `検索語：${filterState.query.trim()}`,
          remove: () => onChange({ ...filterState, query: '' }),
        }]),
    ...filterState.categories.map((value) => ({
      key: `category-${value}`,
      label: `カテゴリ：${categoryLabels.get(value) ?? value}`,
      remove: () =>
        onChange({
          ...filterState,
          categories: toggleValue(filterState.categories, value),
        }),
    })),
    ...filterState.difficulties.map((value) => ({
      key: `difficulty-${value}`,
      label: `難易度：${difficultyLabels[value]}`,
      remove: () =>
        onChange({
          ...filterState,
          difficulties: filterState.difficulties.filter(
            (currentValue) => currentValue !== value,
          ),
        }),
    })),
    ...filterState.riskLevels.map((value) => ({
      key: `risk-${value}`,
      label: `危険度：${riskLabels[value]}`,
      remove: () =>
        onChange({
          ...filterState,
          riskLevels: filterState.riskLevels.filter(
            (currentValue) => currentValue !== value,
          ),
        }),
    })),
    ...filterState.statuses.map((value) => ({
      key: `status-${value}`,
      label: `情報の確度：${statusLabels[value]}`,
      remove: () =>
        onChange({
          ...filterState,
          statuses: filterState.statuses.filter(
            (currentValue) => currentValue !== value,
          ),
        }),
    })),
    ...filterState.surfaces.map((value) => ({
      key: `surface-${value}`,
      label: `Codex環境：${getSurfaceLabel(value)}`,
      remove: () =>
        onChange({
          ...filterState,
          surfaces: toggleValue(filterState.surfaces, value),
        }),
    })),
    ...filterState.outputs.map((value) => ({
      key: `output-${value}`,
      label: `成果物：${value}`,
      remove: () =>
        onChange({
          ...filterState,
          outputs: toggleValue(filterState.outputs, value),
        }),
    })),
    ...filterState.freshnesses.map((value) => ({
      key: `freshness-${value}`,
      label: `情報の鮮度：${freshnessLabels[value]}`,
      remove: () =>
        onChange({
          ...filterState,
          freshnesses: filterState.freshnesses.filter(
            (currentValue) => currentValue !== value,
          ),
        }),
    })),
  ]

  return (
    <div className="filter-panel">
      <div className="filter-panel-heading">
        <div>
          <p className="eyebrow">検索結果を絞り込む</p>
          <h2 id="filter-title">絞り込み条件</h2>
        </div>
        <button
          className="filter-toggle"
          type="button"
          aria-expanded={isOpen}
          aria-controls="filter-panel-content"
          onClick={() => setIsOpen((currentValue) => !currentValue)}
        >
          {isOpen ? '条件を閉じる' : '条件を表示'}
          {activeFilterCount > 0 && <span>{activeFilterCount}件選択中</span>}
        </button>
      </div>

      {isOpen && (
        <div className="filter-panel-content" id="filter-panel-content">
          <FilterGroup
            title="カテゴリ"
            options={categoryOptions}
            selectedValues={filterState.categories}
            onToggle={(value) =>
              onChange({
                ...filterState,
                categories: toggleValue(filterState.categories, value),
              })
            }
          />
          <FilterGroup
            title="難易度"
            options={filterOptions.difficulties.map((value) => ({
              value,
              label: difficultyLabels[value],
            }))}
            selectedValues={filterState.difficulties}
            onToggle={(value) =>
              onChange({
                ...filterState,
                difficulties: toggleValue(
                  filterState.difficulties,
                  value,
                ) as SearchFilterState['difficulties'],
              })
            }
          />
          <FilterGroup
            title="危険度"
            options={filterOptions.riskLevels.map((value) => ({
              value,
              label: riskLabels[value],
            }))}
            selectedValues={filterState.riskLevels}
            onToggle={(value) =>
              onChange({
                ...filterState,
                riskLevels: toggleValue(
                  filterState.riskLevels,
                  value,
                ) as SearchFilterState['riskLevels'],
              })
            }
          />
          <FilterGroup
            title="情報の確度"
            options={filterOptions.statuses.map((value) => ({
              value,
              label: statusLabels[value],
            }))}
            selectedValues={filterState.statuses}
            onToggle={(value) =>
              onChange({
                ...filterState,
                statuses: toggleValue(
                  filterState.statuses,
                  value,
                ) as SearchFilterState['statuses'],
              })
            }
          />
          <FilterGroup
            title="Codex環境"
            options={filterOptions.surfaces.map((value) => ({
              value,
              label: getSurfaceLabel(value),
            }))}
            selectedValues={filterState.surfaces}
            onToggle={(value) =>
              onChange({
                ...filterState,
                surfaces: toggleValue(filterState.surfaces, value),
              })
            }
          />
          <FilterGroup
            title="成果物"
            options={filterOptions.outputs.map((value) => ({ value, label: value }))}
            selectedValues={filterState.outputs}
            onToggle={(value) =>
              onChange({
                ...filterState,
                outputs: toggleValue(filterState.outputs, value),
              })
            }
          />
          <FilterGroup
            title="情報の鮮度"
            options={filterOptions.freshnesses.map((value) => ({
              value,
              label: freshnessLabels[value],
            }))}
            selectedValues={filterState.freshnesses}
            onToggle={(value) =>
              onChange({
                ...filterState,
                freshnesses: toggleValue(
                  filterState.freshnesses,
                  value,
                ) as SearchFilterState['freshnesses'],
              })
            }
          />
        </div>
      )}

      <div className="selected-conditions" aria-live="polite">
        <div className="selected-conditions-heading">
          <h3>選択中の条件</h3>
          {selectedConditions.length > 0 && (
            <button type="button" onClick={onClear}>すべて解除</button>
          )}
        </div>
        {selectedConditions.length > 0 ? (
          <ul>
            {selectedConditions.map((condition) => (
              <li key={condition.key}>
                <span>{condition.label}</span>
                <button
                  type="button"
                  aria-label={`${condition.label}を解除`}
                  onClick={condition.remove}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>条件は選択されていません．</p>
        )}
      </div>
    </div>
  )
}
