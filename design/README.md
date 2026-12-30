# Homerun design

The look the dashboard is built to. `screens/` holds what every page must look
like, `canvas/` the source of each one (`<Name>.dc.html`, plain HTML with inline
styles, the exact sizes and copy), and this page the rules behind them. The
matching code is `src/routes/layout.css` (tokens) and `src/lib/components/`.

## Principles

1. **One screen answers one question.** The Overview says what needs you. A
   service page says whether it runs. Anything else is one click away, not on
   the same screen.
2. **Say it once.** No value appears twice on a page: no count in the title and
   in a tile, no icon that repeats its label. Navigation is the exception: the
   sidebar, a service's tabs and the settings side navigation carry icons, to be
   found at a glance.
3. **One frame per section.** On a page made of several sections, settings and
   forms above all, each section sits in its own hairline frame, slightly lifted
   from the page in the dark theme. No shadow, and no frame inside a frame:
   inside, hairlines and space separate the rows. The Overview pages and plain
   lists stay unframed. The screens in `screens/` predate these frames.
4. **Colour means something.** The accent marks where you are and the one main
   action. Green, amber and red are statuses. Everything else is ink on paper.
5. **Plain words.** "Failing", "Last deploy", "Who can read". No jargon in a
   label, no sentence that explains the page you are already on.

## Tokens

| Role            | Light                         | Dark                          | Class                            |
| --------------- | ----------------------------- | ----------------------------- | -------------------------------- |
| Page            | `#FFFFFF`                     | `#131112`                     | `bg-bg`                          |
| Sidebar, strip  | `#FBFAFA`                     | `#0E0C0D`                     | `bg-side`                        |
| Hover, tile     | `#F5F3F3`                     | `#1E1B1C`                     | `bg-surface-2`                   |
| Selected        | `#E6E1E2`                     | `#322D2F`                     | `bg-surface-3`                   |
| Hairline        | `#EBE7E8`                     | `#282425`                     | `border-border`                  |
| Control border  | `#D8D2D4`                     | `#3D383A`                     | `border-border-light`            |
| Text            | `#1C1719`                     | `#F4F1F2`                     | `text-text`                      |
| Second level    | `#665E61`                     | `#ABA3A6`                     | `text-text-muted`                |
| Third level     | `#756D70`                     | `#958D90`                     | `text-text-subtle`               |
| Accent          | `#7B232F`                     | `#E79AA5`                     | `text-accent`                    |
| Main button     | `#7B232F`                     | `#8E2C3A`                     | `<Button>`                       |
| Good, busy, bad | `#15784D` `#9A5B0B` `#C4281C` | `#4CC38A` `#E5A54B` `#F97066` | `text-ok` `text-warn` `text-bad` |

People can pick another accent (`ServicesBlue`): never write a hex in a page.

## Type

Nunito, and Geist Mono for logs, commands and code only (13px).

| Use           | Size / line | Weight | How                               |
| ------------- | ----------- | ------ | --------------------------------- |
| Page title    | 28 / 36     | 800    | `PageHeader` (26px on a phone)    |
| Big number    | 28 to 32    | 800    | `metric`                          |
| Section title | 16 / 24     | 800    | `section-title`, or `PageSection` |
| Body          | 14 / 20     | 500    | inherited (15px on a phone)       |
| Name, label   | 14 / 20     | 700    | `font-semibold`                   |
| Small         | 13 / 18     | 500    | `text-xs`                         |

Nothing is smaller than 13px, except a phone's tab bar. No uppercase labels.

## Space and shape

- A page is `<div class="page">`: 32px between blocks, 40px above, up to 48px on
  the sides, the full width of the window.
- Toolbar to table: 20px. Heading to its content: 20px. Between two columns: 56
  to 80px. Between form fields: 24px.
- Controls are 36px high (44px for a phone's main buttons). Icon buttons are
  36px squares, icons 16px inside buttons and 18px alone.
- Corners: 6px on buttons, fields and tiles; 10px on the few bordered blocks; a
  full circle for dots and avatars only. No shadows outside menus and dialogs.

## Building blocks

| Need                                 | Component                                          |
| ------------------------------------ | -------------------------------------------------- |
| Title, sentence, actions, breadcrumb | `page/header.svelte`                               |
| A titled block on a page             | `page/section.svelte`                              |
| Pages of one thing                   | `tab-nav.svelte`, underlined, one route each       |
| Sections inside a tab                | `section-nav.svelte`, a segmented control of links |
| Settings pages                       | `page/side-nav.svelte`, a column on the left       |
| Filters and view switches            | `segmented.svelte`                                 |
| Search, main filter, view switch     | `entity/toolbar.svelte` (`quick`, `trailing`)      |
| A list                               | `table/frame.svelte` around a real `<table>`       |
| The first cell                       | `table/name.svelte` with `mark.svelte`             |
| A row's or page's extra actions      | `table/row-menu.svelte`                            |
| A status                             | `status/state.svelte` or `status/badge.svelte`     |
| A line over time                     | `chart/area.svelte`                                |
| A line in a table                    | `sparkline.svelte` with `filled={false}`           |
| A share of a whole                   | `meter.svelte`                                     |
| A command or address to copy         | `command-strip.svelte`                             |
| Nothing yet                          | `empty-state.svelte`                               |

### Header

`PageHeader` holds the title, one short sentence at most, and up to three
actions: the main one last, filled. A second one is outlined. Anything rarer
goes in the "…" menu. A page inside another shows its parents above the title,
which `PageHeader` works out by itself.

### Tables

Real `<table>`, sentence-case headers, the name first, status in the same place
on every list, actions last in a "…" menu with an `sr-only` header. Give each
`<tr>` `data-row` for the hover. Column widths are percentages. A row's one
useful action can be a visible outlined button (`Open`, `Restore`); the rest
stays in the menu. Five columns is plenty, six is the most. The services list is
the exception: people compare services there, so it also has what each runs, its
CPU and its memory. Row details that people rarely compare go on the item's
page.

### Status

A dot and a word: green "Running", amber for in progress or worth a look, an
empty ring for stopped, and a red circled mark for failed. Colour never stands
alone. A label is one or two words.

### Forms

Label in bold above, a hint in small type under, two or three fields a row. A
switch sits right of its label on a hairline row. One "Save changes" per
section, under it, filled. Danger zone comes last: each action is a row with a
red button on the right.

### Words

- Sentence case, no full stop in a label, one in a sentence.
- "now", "5 min ago", "3 h ago", "Yesterday", "4 days ago", "Dec 19".
- A button says what happens: "Back up now", "Add a service".
- An empty filter says "Nothing matches. Try another word or show all."
- An error says what to do next, not what a program threw.

## Phone

Top bar with search and notifications, four tabs at the bottom (Overview,
Services, Deployments, More). Lists drop to a name, a line under it and a
status. Tabs and segmented controls scroll sideways, the page never does. A row
that leads somewhere ends with a chevron and is at least 56px high.

## Accessibility

Text is at least 4.5:1 on its background in both themes. Every icon-only button
has an `aria-label`. Focus shows a ring. Charts have a text label, and can be
read with the arrow keys.

## Changing the design

Change the code, then this page if a rule moved. `screens/` and `canvas/` are
the reference the first version was built from. Compare a page with
`mise run design`, which runs the dashboard on made-up data.
