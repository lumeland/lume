---
title: Typst integration test
url: /index.html
example:
  name: Lume
  tags:
    - Typst
    - JSON
---
#include "_include/content.typ"
#assert.eq(sys.inputs.at("x-target"), "html")
