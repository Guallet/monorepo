---
title: Categories and rules
description: Organise spending in two levels, and write rules that suggest a category.
---

## Categories

Categories have two levels: a parent such as **Transport**, and the categories
in it, such as **Public transport** and **Parking**. Each has a name, an icon and
a colour. You start with a default set that you can change as you like.

![The categories screen](/img/screenshots/categories.webp)

Budgets and reports add up by category, so a small set that you use consistently
works better than a long one.

You can't delete a category while it still has subcategories, or while a rule
uses it. When you delete one, its transactions stay and lose their category.

## Rules

A rule says "when a transaction looks like this, suggest that category". Open
**Categories → Rules**.

![The rules screen, with two rules in order](/img/screenshots/rules.webp)

### Conditions

A rule has one or more conditions, and matches when **all** or **any** of them
do.

| Field              | How it can be compared                                                     |
| ------------------ | -------------------------------------------------------------------------- |
| Account            | is, is not, is in a list, is not in a list                                 |
| Description, notes | equals, doesn't equal, contains, matches a regular expression              |
| Amount             | equals, doesn't equal, greater or less than, greater or less than or equal |
| Date               | equals, doesn't equal, before, after, between                              |

Spending is negative, so "more than 100 spent" is **amount is less than -100**.

### Order matters

Rules run from top to bottom and the first match wins. Put specific rules above
general ones, and drag them to reorder.

### What a rule does and doesn't do

- It suggests a category in the [inbox](transactions.md#the-inbox). You confirm
  it there.
- It applies to transactions already waiting in the inbox too, as soon as you
  save it.
- It never changes a transaction that already has a category.

### Regular expressions

**Matches** takes a regular expression of up to 2,000 characters, and ignores
upper and lower case. Lookaheads, backreferences and more than 1,000 repeats
aren't supported.

### Limits

You can have up to 1,000 rules with up to 50 conditions each.
