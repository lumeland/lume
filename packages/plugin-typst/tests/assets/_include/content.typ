#import "alert.typ": alert

#let data = json(bytes(sys.inputs.at("x-data")))
#let target = sys.inputs.at("x-target")

#assert.eq(data.title, "Typst integration test")
#assert.eq(data.example.name, "Lume")
#assert.eq(data.example.tags, ("Typst", "JSON"))
#assert(target == "html" or target == "pdf" or target == "svg")

= #data.title

Nested data: #data.example.name

Target: #target

#alert[Imported component works.]

This page serves as a living integration test and documentation for the custom `lume-typst` plugin. It is written entirely in `.typ` and rendered directly to HTML by Lume.

Typst's math and styling engines compile natively for web output:

$ integral_0^infinity e^(-x^2) dif x = sqrt(pi)/2 $

We can import local `.typ` files seamlessly. The following alert box is imported from an adjacent file:

#alert[
  This custom Typst component is successfully imported from `components.typ`!
]

The plugin can render the same source to multiple formats simultaneously using the `outputs` array. Check out the vector versions of the companion file:

- #link("/index.pdf")[View PDF Export]
- #link("/index.svg")[View SVG Export]
