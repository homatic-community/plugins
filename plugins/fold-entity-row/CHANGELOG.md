# Changelog

## 0.1.0
- First version: fold with a head row and basic entity rows, `open`, `padding`, `group_config`, `clickable`,
  `fold_row` actions and nested folds.
- Head and rows are drawn by the app as real entities-card rows (`ChildCard as="row"`), so every row type works.
  Rows are drawn by the plugin only with `group_config`, `state_color` or a `fold_row` action.
