---
title: Typst integration test
url: /index.svg
example:
  name: Lume
  tags:
    - Typst
    - JSON
---
#include "_include/content.typ"
#assert.eq(sys.inputs.at("x-target"), "svg")
