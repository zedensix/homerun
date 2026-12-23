---
page_title: "homerun_redirect (Resource)"
description: "A host or path redirected or proxied to a URL."
---

# homerun_redirect (Resource)

A host or path redirected or proxied to a URL.

## Example usage

```terraform
resource "homerun_redirect" "example" {
  source      = "www.example.com"
  destination = "https://example.com"
}
```

## Schema

### Required

- `destination` (String)
- `source` (String)

### Optional

- `auth_required` (Boolean) Defaults to `false`.
- `enabled` (Boolean) Defaults to `true`.
- `keep_path` (Boolean) Defaults to `true`.
- `permanent` (Boolean) Defaults to `true`.
- `proxy` (Boolean) Defaults to `false`.
- `site_id` (String)

### Read-only

- `id` (String) The object's id.

## Import

Import an existing object by its id, with an `import` block:

```terraform
import {
  to = homerun_redirect.example
  id = "<id>"
}
```

or the command line:

```shell
terraform import homerun_redirect.example "<id>"
```
