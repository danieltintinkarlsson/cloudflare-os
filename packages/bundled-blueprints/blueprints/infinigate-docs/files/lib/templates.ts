// Starting points for Infinigate documents. They follow the structure of Infinigate's partner
// infosheets (e.g. the Cloudflare MSSP infosheet): a title and valid-from line, an intro, a few key
// figures, the business cases, a package comparison, when-to-choose guidance, pricing tables with
// the billing terms underneath, and a contact block. Placeholders are in [square brackets]; an
// agent replaces each with real content, or removes the section when it does not apply.
//
// Voice (Infinigate brand guidelines): "we / our" for Infinigate, "you / your" for the partner,
// headings in sentence case, no emoji, no exclamation marks.

export interface DocumentTemplate {
  name: string;
  description: string;
  markdown: string;
}

const INFOSHEET = `# [Vendor] [programme or service]

Partner infosheet · valid from [date]

[Two or three sentences on what the vendor does and why it matters to a partner. Plain facts, no superlatives.]

| [Figure] | [Figure] | [Figure] |
| --- | --- | --- |
| **[330+]** | **[100%]** | **[>20%]** |
| [what it counts] | [what it counts] | [what it counts] |

## Key business cases with [programme]

| [Business case] | [Business case] |
| --- | --- |
| **[Replace legacy VPN with Zero Trust]**<br>[Two sentences: the customer's problem, then what changes.] | **[Replace MPLS and modernise the WAN]**<br>[Two sentences.] |
| **[Secure remote and hybrid work]**<br>[Two sentences.] | **[Protect and accelerate web shops and apps]**<br>[Two sentences.] |

## Packages

[One sentence on how the packages are structured and who they suit.]

| Capability | [Essentials] | [Advantage] | [Premier] |
| --- | --- | --- | --- |
| [Capability] | Included | Included | Included |
| [Capability] | Add-on | Included | Included |
| [Capability] | n/a | Included | Included |
| [Capability with a limit] | [1 Mbit/s] | [2 Mbit/s] | [3 Mbit/s] |

[Note on what every package includes.]

## When [the smaller option] is enough, and when [the larger] makes sense

| When [the smaller option] is enough | When [the larger option] makes sense |
| --- | --- |
| [Situation, in one or two sentences.] | [Situation, in one or two sentences.] |

## Pricing

All prices are partner purchase prices per [month] in [USD], excluding VAT. [Billing basis and payment terms.]

| Product | Unit | Price |
| --- | --- | --- |
| [Product] | per seat / month | [$ 0.00] |
| [Product] | per seat / month | [$ 0.00] |
| [Product] | per [unit] / month | [$ 0.00] |

### Add-ons

| Add-on | Base per month | Additional above included volume |
| --- | --- | --- |
| [Add-on] | [$ 0.00 (incl. volume)] | [$ 0.00 / unit] |

## Contact

**Infinigate [team]**<br>[name or team mailbox]<br>[phone]

Confidential. For partners only.`;

const DATASHEET = `# [Product name]

[One sentence on what the product does and for whom.]

| [Figure] | [Figure] | [Figure] |
| --- | --- | --- |
| **[value]** | **[value]** | **[value]** |
| [what it counts] | [what it counts] | [what it counts] |

## Why it matters to your customers

- [Benefit in the customer's words, one line.]
- [Benefit in the customer's words, one line.]
- [Benefit in the customer's words, one line.]

## Specifications

| Specification | Value |
| --- | --- |
| [Spec] | [Value] |
| [Spec] | [Value] |

## Ordering

| Part number | Description | Price |
| --- | --- | --- |
| [SKU] | [Description] | [$ 0.00] |

## Contact

**Infinigate [team]**<br>[name or team mailbox]<br>[phone]`;

export const DOCUMENT_TEMPLATES: DocumentTemplate[] = [
  {
    name: "infosheet",
    description: "A partner infosheet in Infinigate's structure: key figures, business cases, a package comparison, pricing tables and a contact block. Modelled on the Cloudflare MSSP infosheet.",
    markdown: INFOSHEET,
  },
  {
    name: "datasheet",
    description: "A one-product datasheet: key figures, customer benefits, specifications, an ordering table and a contact block.",
    markdown: DATASHEET,
  },
];

export const TEMPLATE_NAMES = DOCUMENT_TEMPLATES.map((t) => t.name);
