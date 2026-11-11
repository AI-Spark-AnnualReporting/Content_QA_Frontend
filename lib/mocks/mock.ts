import type { AppConfig } from '@/lib/api'
import type { AiReview, CompareResult, Pair, PairReview, ReviewModelLabel, ReviewRejection } from '@/types'

/**
 * Sample doc-vs-web-page response, used when the page URL has ?mock=1.
 * Pairs are in reading order. Regenerate freely; the shape follows the backend contract.
 * The AI review (labels, counts, chunks, cost) is added in code below, so it stays consistent with the pairs.
 */
const base: CompareResult = {
  "left": {
    "label": "Annual Report 2025 - Draft 20.docx",
    "kind": "doc",
    "blocks": 26,
    "chars": 1428,
    "role": "approved"
  },
  "right": {
    "label": "https://example.com/annual-report-2025/chairman",
    "kind": "web",
    "blocks": 25,
    "chars": 1337,
    "role": "checked"
  },
  "similarity": {
    "overall": 81.8,
    "blocks_matched_pct": 82.6,
    "approved_coverage_pct": 86.1,
    "approved_coverage_confirmed_pct": 81.8,
    "extra_on_page_pct": 4.7
  },
  "summary": {
    "same": 15,
    "changed": 8,
    "only_left": 3,
    "only_right": 2
  },
  "scrape": {
    "url": "https://example.com/annual-report-2025/chairman",
    "quality": "pass",
    "warnings": [
      "Cookie banner text was removed",
      "2 images had no alt text"
    ],
    "blocks": 21,
    "compared_blocks": 21,
    "seconds": 41.7,
    "page": {
      "slug": "chairman",
      "label": "Chairman's Message",
      "lang": "en"
    },
    "template": {
      "mode": "auto",
      "cache": "miss",
      "pages_learned": 3,
      "learned_at": "2026-10-06T09:12:00Z"
    },
    "ai": {
      "enabled": true,
      "model": "gpt-4.1",
      "prompt_version": "ai-refine-v3",
      "temperature": 0,
      "status": "refined",
      "page_review": null,
      "page_fallback": null,
      "prices_per_1m": { "input": 2.0, "cached_input": 0.5, "output": 8.0, "source": "default" },
      "decisions": { "drop_chrome": 2, "drop_duplicate": 0, "retype": 1, "merge": 1, "merged_pieces": 2, "reorder": 1, "restore": 1 },
      "rejections": [
        { "kind": "change", "ref": "R13", "why": "a stat value followed by its caption: value and caption stay separate blocks", "page": "chairman" }
      ],
      "budget_stopped": false,
      "summary": {
        "kept": 22, "dropped": 2, "dropped_chrome": 2, "dropped_duplicate": 0, "restored": 1, "merged": 1,
        "merged_pieces": 2, "reordered": 1, "retyped": 1, "rejected": 1, "ignored": 1, "cost_usd": 0.006526, "calls": 1,
        "cache_hits": 0, "input_tokens": 2275, "cached_input_tokens": 0, "output_tokens": 247
      },
      "cost": {
        "totals": {
          "calls": 1, "cache_hits": 0, "skipped": 0, "errors": 0, "input_tokens": 2275, "cached_input_tokens": 0,
          "uncached_input_tokens": 2275, "output_tokens": 247, "cost_usd": 0.006526, "saved_by_cache_usd": 0,
          "pages": 1, "pages_with_ai": 1, "avg_cost_per_page_usd": 0.006526
        },
        "budget": { "max_usd": 2.0, "spent_usd": 0.006526, "stopped": false },
        "warnings": [],
        "prices_per_1m": { "input": 2.0, "cached_input": 0.5, "output": 8.0, "source": "default" }
      },
      "blocks": {
        "R1": {
          "ai_decision": "retype",
          "ai_reason": "page title shown at 84px, not body text",
          "ai_original": { "type": "paragraph", "level": null, "section_path": ["Chairman's Message"] }
        },
        "R11": {
          "ai_decision": "merge",
          "ai_reason": "one sentence split across two columns",
          "ai_merged_from": ["R11", "R11x"],
          "ai_original_texts": ["Employee headcount reached 3,150,", "with Saudization at 94%."]
        },
        "R9": {
          "ai_decision": "reorder",
          "ai_reason": "section heading was read after its first paragraph",
          "ai_original_position": 12
        },
        "R16": {
          "ai_decision": "restore",
          "ai_reason": "real content in a tab the rules treated as a hidden copy",
          "ai_restored_from": { "cid": "d4.1", "dropped_as": "hidden-copy", "source": "js-drop" }
        }
      },
      "dropped_blocks": [
        { "id": "R0a", "text": "Scroll to explore", "type": "paragraph", "ai_decision": "drop_chrome", "ai_reason": "scroll hint, not report content" },
        { "id": "R0b", "text": "Read more", "type": "paragraph", "ai_decision": "drop_chrome", "ai_reason": "call-to-action link label" }
      ],
      "dropped_total": 2
    }
  },
  "pairs": [
    {
      "status": "same",
      "left": {
        "id": "L1",
        "text": "Chairman's Message",
        "section": "Chairman's Message",
        "type": "heading",
        "level": 1,
        "index": 0
      },
      "right": {
        "id": "R1",
        "text": "Chairman's Message",
        "section": "Chairman's Message",
        "type": "heading",
        "level": 1,
        "index": 0
      },
      "similarity": 100.0,
      "diff": [
        [
          0,
          "Chairman's Message"
        ]
      ],
      "moved": false
    },
    {
      "status": "same",
      "left": {
        "id": "L2",
        "text": "Dear Shareholders,",
        "section": "Chairman's Message",
        "type": "paragraph",
        "level": null,
        "index": 1
      },
      "right": {
        "id": "R2",
        "text": "Dear Shareholders,",
        "section": "Chairman's Message",
        "type": "paragraph",
        "level": null,
        "index": 1
      },
      "similarity": 100.0,
      "diff": [
        [
          0,
          "Dear Shareholders,"
        ]
      ],
      "moved": false
    },
    {
      "status": "changed",
      "left": {
        "id": "L3",
        "text": "In 2025, the Bank delivered a net profit of SAR 1,214 million, an increase of 18% compared with the previous year.",
        "section": "Chairman's Message",
        "type": "paragraph",
        "level": null,
        "index": 2
      },
      "right": {
        "id": "R3",
        "text": "In 2025, the Bank delivered a net profit of SAR 1,241 million, an increase of 81% compared with the previous year.",
        "section": "Chairman's Message",
        "type": "paragraph",
        "level": null,
        "index": 2
      },
      "similarity": 98.2,
      "diff": [
        [
          0,
          "In 2025, the Bank delivered a net profit of SAR "
        ],
        [
          -1,
          "1,214"
        ],
        [
          1,
          "1,241"
        ],
        [
          0,
          " million, an increase of "
        ],
        [
          -1,
          "18%"
        ],
        [
          1,
          "81%"
        ],
        [
          0,
          " compared with the previous year."
        ]
      ],
      "moved": false
    },
    {
      "status": "same",
      "left": {
        "id": "L4",
        "text": "This result reflects the disciplined execution of our strategy and the commitment of our people across every region we serve.",
        "section": "Chairman's Message",
        "type": "paragraph",
        "level": null,
        "index": 3
      },
      "right": {
        "id": "R4",
        "text": "This result reflects the disciplined execution of our strategy and the commitment of our people across every region we serve.",
        "section": "Chairman's Message",
        "type": "paragraph",
        "level": null,
        "index": 3
      },
      "similarity": 100.0,
      "diff": [
        [
          0,
          "This result reflects the disciplined execution of our strategy and the commitment of our people across every region we serve."
        ]
      ],
      "moved": false
    },
    {
      "status": "same",
      "left": {
        "id": "L5",
        "text": "On behalf of the Board, I would like to thank the Custodian of the Two Holy Mosques and His Royal Highness the Crown Prince for their continued support.",
        "section": "Chairman's Message",
        "type": "paragraph",
        "level": null,
        "index": 4
      },
      "right": {
        "id": "R5",
        "text": "On behalf of the Board, I would like to thank the Custodian of the Two Holy Mosques and His Royal Highness the Crown Prince for their continued support.",
        "section": "Chairman's Message",
        "type": "paragraph",
        "level": null,
        "index": 4
      },
      "similarity": 100.0,
      "diff": [
        [
          0,
          "On behalf of the Board, I would like to thank the Custodian of the Two Holy Mosques and His Royal Highness the Crown Prince for their continued support."
        ]
      ],
      "moved": false
    },
    {
      "status": "same",
      "left": {
        "id": "L6",
        "text": "Strategy",
        "section": "Strategy",
        "type": "heading",
        "level": 1,
        "index": 5
      },
      "right": {
        "id": "R6",
        "text": "Strategy",
        "section": "Strategy",
        "type": "heading",
        "level": 1,
        "index": 5
      },
      "similarity": 100.0,
      "diff": [
        [
          0,
          "Strategy"
        ]
      ],
      "moved": false
    },
    {
      "status": "same",
      "left": {
        "id": "L7",
        "text": "Our strategy remains focused on digital transformation, customer experience and sustainable growth.",
        "section": "Strategy",
        "type": "paragraph",
        "level": null,
        "index": 6
      },
      "right": {
        "id": "R7",
        "text": "Our strategy remains focused on digital transformation, customer experience and sustainable growth.",
        "section": "Strategy",
        "type": "paragraph",
        "level": null,
        "index": 6
      },
      "similarity": 100.0,
      "diff": [
        [
          0,
          "Our strategy remains focused on digital transformation, customer experience and sustainable growth."
        ]
      ],
      "moved": false
    },
    {
      "status": "changed",
      "left": {
        "id": "L8",
        "text": "We launched three new digital products in 2025, bringing the share of transactions completed through digital channels to 87%.",
        "section": "Strategy",
        "type": "paragraph",
        "level": null,
        "index": 7
      },
      "right": {
        "id": "R8",
        "text": "We launched three new digital products in 2025, bringing the share of transactions completed through digital channels to 78%.",
        "section": "Strategy",
        "type": "paragraph",
        "level": null,
        "index": 7
      },
      "similarity": 99.2,
      "diff": [
        [
          0,
          "We launched three new digital products in 2025, bringing the share of transactions completed through digital channels to "
        ],
        [
          -1,
          "87%."
        ],
        [
          1,
          "78%."
        ]
      ],
      "moved": false
    },
    {
      "status": "only_left",
      "left": {
        "id": "L9",
        "text": "Our Vision 2030 alignment programme now covers every business line.",
        "section": "Strategy",
        "type": "paragraph",
        "level": null,
        "index": 8
      },
      "right": null,
      "similarity": 0.0,
      "diff": [],
      "moved": false
    },
    {
      "status": "same",
      "left": {
        "id": "L10",
        "text": "Operational Highlights",
        "section": "Operational Highlights",
        "type": "heading",
        "level": 1,
        "index": 9
      },
      "right": {
        "id": "R9",
        "text": "Operational Highlights",
        "section": "Operational Highlights",
        "type": "heading",
        "level": 1,
        "index": 8
      },
      "similarity": 100.0,
      "diff": [
        [
          0,
          "Operational Highlights"
        ]
      ],
      "moved": false
    },
    {
      "status": "changed",
      "left": {
        "id": "L11",
        "text": "We opened 12 new branches across the Kingdom and expanded our ATM network to more than 900 machines.",
        "section": "Operational Highlights",
        "type": "paragraph",
        "level": null,
        "index": 10
      },
      "right": {
        "id": "R10",
        "text": "We opened 12 new branches across the Kingdom and expanded our ATM network to over 900 machines.",
        "section": "Operational Highlights",
        "type": "paragraph",
        "level": null,
        "index": 9
      },
      "similarity": 95.4,
      "diff": [
        [
          0,
          "We opened 12 new branches across the Kingdom and expanded our ATM network to "
        ],
        [
          -1,
          "more than"
        ],
        [
          1,
          "over"
        ],
        [
          0,
          " 900 machines."
        ]
      ],
      "moved": true
    },
    {
      "status": "same",
      "left": {
        "id": "L12",
        "text": "Employee headcount reached 3,150, with Saudization at 94%.",
        "section": "Operational Highlights",
        "type": "paragraph",
        "level": null,
        "index": 11
      },
      "right": {
        "id": "R11",
        "parts": ["R11", "R11x"],
        "text": "Employee headcount reached 3,150, with Saudization at 94%.",
        "section": "Operational Highlights",
        "type": "paragraph",
        "level": null,
        "index": 10
      },
      "similarity": 100.0,
      "diff": [
        [
          0,
          "Employee headcount reached 3,150, with Saudization at 94%."
        ]
      ],
      "moved": false
    },
    {
      "status": "only_right",
      "left": null,
      "right": {
        "id": "R12",
        "text": "Find your nearest branch using our branch locator.",
        "section": "Operational Highlights",
        "type": "paragraph",
        "level": null,
        "index": 11
      },
      "similarity": 0.0,
      "diff": [],
      "moved": false
    },
    {
      "status": "same",
      "left": {
        "id": "L13",
        "text": "Financial Performance",
        "section": "Financial Performance",
        "type": "heading",
        "level": 1,
        "index": 12
      },
      "right": {
        "id": "R13",
        "text": "Financial Performance",
        "section": "Financial Performance",
        "type": "heading",
        "level": 1,
        "index": 12
      },
      "similarity": 100.0,
      "diff": [
        [
          0,
          "Financial Performance"
        ]
      ],
      "moved": false
    },
    {
      "status": "changed",
      "left": {
        "id": "L14",
        "text": "Customer deposits grew to SAR 98.4 billion, reflecting the trust our customers place in us.",
        "section": "Financial Performance",
        "type": "paragraph",
        "level": null,
        "index": 13
      },
      "right": {
        "id": "R14",
        "text": "Customer deposits grew to SAR 98.4 billion reflecting the continued trust our clients place in us.",
        "section": "Financial Performance",
        "type": "paragraph",
        "level": null,
        "index": 13
      },
      "similarity": 88.9,
      "diff": [
        [
          0,
          "Customer deposits grew to SAR 98.4 "
        ],
        [
          -1,
          "billion,"
        ],
        [
          1,
          "billion"
        ],
        [
          0,
          " reflecting the "
        ],
        [
          1,
          "continued "
        ],
        [
          0,
          "trust our "
        ],
        [
          -1,
          "customers"
        ],
        [
          1,
          "clients"
        ],
        [
          0,
          " place in us."
        ]
      ],
      "moved": false
    },
    {
      "status": "changed",
      "left": {
        "id": "L14b",
        "text": "Net income rose 14% to SAR 4.2 billion, driven by higher financing income and disciplined cost control. Return on equity improved to 13.1%, the highest level in five years.",
        "section": "Financial Performance",
        "type": "paragraph",
        "level": null,
        "index": 13
      },
      "right": {
        "id": "R14b",
        "text": "Net income rose 14% to SAR 4.2 billion, driven by higher financing income and disciplined cost control.",
        "section": "Financial Performance",
        "type": "paragraph",
        "level": null,
        "index": 13
      },
      "similarity": 59.9,
      "diff": [
        [
          0,
          "Net income rose 14% to SAR 4.2 billion, driven by higher financing income and disciplined cost control."
        ],
        [
          -1,
          " Return on equity improved to 13.1%, the highest level in five years."
        ]
      ],
      "moved": false,
      "excerpt": true
    },
    {
      "status": "same",
      "left": {
        "id": "L15",
        "text": "Total assets increased by 9.6% to SAR 142.7 billion.",
        "section": "Financial Performance",
        "type": "paragraph",
        "level": null,
        "index": 14
      },
      "right": {
        "id": "R15",
        "text": "Total assets increased by 9.6% to SAR 142.7 billion.",
        "section": "Financial Performance",
        "type": "paragraph",
        "level": null,
        "index": 14
      },
      "similarity": 100.0,
      "diff": [
        [
          0,
          "Total assets increased by 9.6% to SAR 142.7 billion."
        ]
      ],
      "moved": false
    },
    {
      "status": "same",
      "left": {
        "id": "L16",
        "text": "Operating expenses were contained at SAR 2.1 billion, improving the cost-to-income ratio to 41.2%.",
        "section": "Financial Performance",
        "type": "paragraph",
        "level": null,
        "index": 15
      },
      "right": {
        "id": "R16",
        "text": "Operating expenses were contained at SAR 2.1 billion, improving the cost-to-income ratio to 41.2%.",
        "section": "Financial Performance",
        "type": "paragraph",
        "level": null,
        "index": 15
      },
      "similarity": 100.0,
      "diff": [
        [
          0,
          "Operating expenses were contained at SAR 2.1 billion, improving the cost-to-income ratio to 41.2%."
        ]
      ],
      "moved": false
    },
    {
      "status": "same",
      "left": {
        "id": "L17",
        "text": "Dividends",
        "section": "Dividends",
        "type": "heading",
        "level": 1,
        "index": 16
      },
      "right": {
        "id": "R17",
        "text": "Dividends",
        "section": "Dividends",
        "type": "heading",
        "level": 1,
        "index": 16
      },
      "similarity": 100.0,
      "diff": [
        [
          0,
          "Dividends"
        ]
      ],
      "moved": false
    },
    {
      "status": "only_left",
      "left": {
        "id": "L18",
        "text": "The Board recommends a cash dividend of SAR 0.50 per share for the second half of 2025, subject to General Assembly approval.",
        "section": "Dividends",
        "type": "paragraph",
        "level": null,
        "index": 17
      },
      "right": null,
      "similarity": 0.0,
      "diff": [],
      "moved": false,
      "maybe_elsewhere": true,
      "reason": "A near-identical paragraph (96% similar) is on /annual-report-2025/dividends"
    },
    {
      "status": "same",
      "left": {
        "id": "L19",
        "text": "Total dividends for the year amount to SAR 1.00 per share.",
        "section": "Dividends",
        "type": "paragraph",
        "level": null,
        "index": 18
      },
      "right": {
        "id": "R18",
        "text": "Total dividends for the year amount to ﷼ 1.00 per share.",
        "section": "Dividends",
        "type": "paragraph",
        "level": null,
        "index": 17
      },
      "similarity": 100.0,
      "diff": [
        [
          0,
          "Total dividends for the year amount to "
        ],
        [
          -1,
          "SAR"
        ],
        [
          1,
          "﷼"
        ],
        [
          0,
          " 1.00 per share."
        ]
      ],
      "moved": false,
      "format_only": true
    },
    {
      "status": "same",
      "left": {
        "id": "L20",
        "text": "Looking Ahead",
        "section": "Closing",
        "type": "heading",
        "level": 1,
        "index": 19
      },
      "right": {
        "id": "R19",
        "text": "Looking Ahead",
        "section": "Closing",
        "type": "heading",
        "level": 1,
        "index": 18
      },
      "similarity": 100.0,
      "diff": [
        [
          0,
          "Looking Ahead"
        ]
      ],
      "moved": false
    },
    {
      "status": "changed",
      "left": {
        "id": "L90",
        "text": "Riyadh Air Prime Ascent",
        "section": "Closing",
        "type": "paragraph",
        "level": null,
        "index": 90
      },
      "right": {
        "id": "R90",
        "text": "Riyadh Air",
        "section": "Closing",
        "type": "paragraph",
        "level": null,
        "index": 90
      },
      "similarity": 61.5,
      "diff": [
        [
          0,
          "Riyadh Air"
        ],
        [
          -1,
          " Prime Ascent"
        ]
      ],
      "moved": false
    },
    {
      "status": "changed",
      "left": {
        "id": "L91",
        "text": "8 Jan: Contract Awarded",
        "section": "Closing",
        "type": "paragraph",
        "level": null,
        "index": 91
      },
      "right": {
        "id": "R91",
        "text": "Contract Awarded",
        "section": "Closing",
        "type": "paragraph",
        "level": null,
        "index": 91
      },
      "similarity": 82.1,
      "diff": [
        [
          -1,
          "8 Jan: "
        ],
        [
          0,
          "Contract Awarded"
        ]
      ],
      "moved": false
    },
    {
      "status": "changed",
      "left": {
        "id": "L92",
        "text": "The partnership positions Riyadh Air for its launch in 2025.",
        "section": "Closing",
        "type": "paragraph",
        "level": null,
        "index": 92
      },
      "right": {
        "id": "R92",
        "text": "The partnership positions Riyadh Air for its launch in 2025. Riyadh Air as a global carrier of distinction. 02",
        "section": "Closing",
        "type": "paragraph",
        "level": null,
        "index": 92
      },
      "similarity": 72.4,
      "diff": [
        [
          0,
          "The partnership positions Riyadh Air for its launch in 2025."
        ],
        [
          1,
          " Riyadh Air as a global carrier of distinction. 02"
        ]
      ],
      "moved": false
    },
    {
      "status": "same",
      "left": {
        "id": "L21",
        "text": "Thank you to our shareholders, customers and employees.",
        "section": "Closing",
        "type": "paragraph",
        "level": null,
        "index": 20
      },
      "right": {
        "id": "R20",
        "text": "Thank you to our shareholders, customers and employees.",
        "section": "Closing",
        "type": "paragraph",
        "level": null,
        "index": 19
      },
      "similarity": 100.0,
      "diff": [
        [
          0,
          "Thank you to our shareholders, customers and employees."
        ]
      ],
      "moved": false
    },
    {
      "status": "only_left",
      "left": {
        "id": "L23",
        "text": "Our sustainability report, published alongside this annual report, sets out our progress on the 2030 ESG targets.",
        "section": "Closing",
        "type": "paragraph",
        "level": null,
        "index": 22
      },
      "right": null,
      "similarity": 0.0,
      "diff": [],
      "moved": false,
      "maybe_elsewhere": true,
      "reason": "The words of this paragraph match the Sustainability page; it may have been moved there"
    },
    {
      "status": "only_right",
      "left": null,
      "right": {
        "id": "R21",
        "text": "Download the full Annual Report 2025 (PDF, 12 MB)",
        "section": "Closing",
        "type": "paragraph",
        "level": null,
        "index": 20
      },
      "similarity": 0.0,
      "diff": [],
      "moved": false
    }
  ],
  "notes": [
    "This page covers the Chairman's Message section of the approved document; other sections are not reported as missing.",
    "2 approved paragraphs not found here appear on other pages of the site; they are marked “may be on another page”."
  ],
  "reference": "left"
}

/* ------------------------------------------------------------------------------------------------
 * AI review sample. Four pairs are added to the base so that every verdict, category and label
 * status appears once at least; variants cover every run status and the "off" / crash shapes.
 * ---------------------------------------------------------------------------------------------- */

function clone<T>(v: T): T {
  return structuredClone(v)
}

/** A pair is found by its first block id (left, else right). */
function key(p: Pair): string {
  return String(p.left?.id ?? p.right?.id)
}

function para(id: string, text: string, section: string, index: number) {
  return { id, text, section, type: 'paragraph', level: null, index }
}

/** Added pairs: [block id of the pair they follow, pair]. */
const EXTRA: [string, Pair][] = [
  [
    'L9',
    {
      status: 'only_right',
      left: null,
      right: para('R8x', 'We also opened an innovation lab with a regional fintech partner.', 'Strategy', 8),
      similarity: 0,
      diff: [],
      moved: false,
    },
  ],
  [
    'L16',
    {
      status: 'changed',
      left: para('L16a', 'Capital adequacy ratio: 19.8%', 'Financial Performance', 15),
      right: para('R16a', 'Capital Adequacy Ratio 19.8 %', 'Financial Performance', 15),
      similarity: 89.7,
      diff: [
        [0, 'Capital '],
        [-1, 'adequacy ratio:'],
        [1, 'Adequacy Ratio'],
        [0, ' 19.8'],
        [1, ' '],
        [0, '%'],
      ],
      moved: false,
    },
  ],
  [
    'L92',
    {
      status: 'only_left',
      left: para('L92a', 'Riyadh Air as a global carrier of distinction.', 'Closing', 93),
      right: null,
      similarity: 0,
      diff: [],
      moved: false,
    },
  ],
  [
    'L21',
    {
      status: 'only_left',
      left: para('L22a', '[Insert Chairman’s signature and photo]', 'Closing', 21),
      right: null,
      similarity: 0,
      diff: [],
      moved: false,
    },
  ],
]

type Spec = Partial<Omit<PairReview, 'related'>> & { rel?: string[] }

const m = (verdict: string, category: string, severity: string, confidence: number): ReviewModelLabel => ({
  verdict,
  category,
  severity,
  confidence,
})

/** Labels by pair key. `{L90}` in a reason or guard becomes that pair's number. */
const LABELS: Record<string, Spec> = {
  L3: {
    verdict: 'real_issue',
    category: 'number_changed',
    severity: 'high',
    confidence: 0.97,
    reason: 'Net profit and its growth differ from the approved figures (1,214 vs 1,241 million; 18% vs 81%).',
    status: 'adjusted',
    model: m('real_issue', 'text_changed', 'medium', 0.97),
    guard: 'a figure, unit or currency differs (1,214, 1,241, 18%, 81%) -> number_changed; number_changed is severity high',
  },
  L8: {
    verdict: 'real_issue',
    category: 'number_changed',
    severity: 'high',
    confidence: 0.98,
    reason: 'The digital share of transactions is 78% on the page; the approved figure is 87%.',
  },
  L9: {
    verdict: 'real_issue',
    category: 'missing',
    severity: 'high',
    confidence: 0.9,
    reason: 'The approved sentence on the Vision 2030 programme is not on the page.',
  },
  R8x: {
    verdict: 'real_issue',
    category: 'extra',
    severity: 'medium',
    confidence: 0.82,
    reason: 'This sentence is on the page but not in the approved document.',
    status: 'adjusted',
    model: m('real_issue', 'missing', 'medium', 0.82),
    guard: 'missing on a page-only text -> extra',
  },
  L11: {
    verdict: 'real_issue',
    category: 'text_changed',
    severity: 'low',
    confidence: 0.88,
    reason: '“more than” became “over”; the figure is the same.',
  },
  R12: {
    verdict: 'false_alarm',
    category: 'chrome',
    confidence: 0.93,
    reason: 'A link prompt for the site’s branch locator, not report content.',
  },
  L14: {
    verdict: 'real_issue',
    category: 'text_changed',
    severity: 'medium',
    confidence: 0.86,
    reason: 'Wording changed: “continued” was added and “customers” became “clients”.',
  },
  L14b: {
    verdict: 'uncertain',
    category: 'uncertain',
    confidence: 0.52,
    reason: 'The page shows only the first sentence; the return-on-equity sentence may be on a later slide.',
  },
  L16a: {
    verdict: 'false_alarm',
    category: 'formatting',
    confidence: 0.95,
    reason: 'Only capitalisation, a colon and a space before % differ.',
  },
  L18: {
    verdict: 'false_alarm',
    category: 'other_page',
    confidence: 0.88,
    reason: 'A near-identical dividend paragraph is on the Dividends page of the site.',
  },
  L90: {
    verdict: 'real_issue',
    category: 'text_changed',
    severity: 'medium',
    confidence: 0.74,
    reason: 'The programme name “Prime Ascent” is missing from the page heading.',
  },
  L91: {
    verdict: 'uncertain',
    category: 'uncertain',
    confidence: 0.7,
    reason: 'The date looks like a separate timeline label next to pair {L90}.',
    status: 'downgraded',
    model: m('false_alarm', 'arrangement', 'none', 0.7),
    guard: "arrangement refused: 8, jan are not carried by the related pairs' surplus text",
    rel: ['L90'],
  },
  L92: {
    verdict: 'false_alarm',
    category: 'arrangement',
    confidence: 0.84,
    reason: 'The page joins the next approved sentence (pair {L92a}) and a slide number onto this paragraph.',
    rel: ['L92a'],
  },
  L92a: {
    verdict: 'false_alarm',
    category: 'misaligned',
    confidence: 0.86,
    reason: 'This approved sentence is on the page, at the end of pair {L92}.',
    rel: ['L92'],
  },
  L22a: {
    verdict: 'false_alarm',
    category: 'editorial',
    confidence: 0.96,
    reason: 'A bracketed note for the designer, not report text.',
  },
  L23: { verdict: null, status: 'unreviewed', guard: 'the model returned no label for this pair' },
  R21: {
    verdict: 'uncertain',
    category: 'uncertain',
    confidence: 0.8,
    reason: 'A download button label, not report content.',
    status: 'downgraded',
    model: m('false_alarm', 'chrome', 'none', 0.8),
    guard: 'chrome refused: the text holds a figure',
  },
}

const PRICES = { input: 2.0, cached_input: 0.5, output: 8.0, source: 'default' }
const CHUNK_ISSUES = 9

function isIssue(p: Pair) {
  return p.status !== 'same'
}

function summaryOf(pairs: Pair[]): CompareResult['summary'] {
  const s = { same: 0, changed: 0, only_left: 0, only_right: 0 }
  for (const p of pairs) s[p.status]++
  return s
}

/** Same shape as ai_review._counts. */
function countsOf(pairs: Pair[]): NonNullable<AiReview['counts']> {
  const verdict: Record<string, number> = { real_issue: 0, false_alarm: 0, uncertain: 0, unreviewed: 0 }
  const category: Record<string, number> = Object.fromEntries(
    ['number_changed', 'text_changed', 'missing', 'extra', 'arrangement', 'misaligned', 'chrome', 'formatting', 'other_page', 'editorial', 'uncertain'].map(
      (c) => [c, 0],
    ),
  )
  const severity: Record<string, number> = { high: 0, medium: 0, low: 0 }
  const label_status: Record<string, number> = { reviewed: 0, adjusted: 0, downgraded: 0, unreviewed: 0 }
  for (const p of pairs) {
    const r = p.ai_review
    if (!r) continue
    label_status[r.status]++
    if (r.verdict == null) {
      verdict.unreviewed++
      continue
    }
    verdict[r.verdict]++
    if (r.category) category[r.category]++
    if (r.severity) severity[r.severity]++
  }
  return { verdict, category, severity, label_status }
}

function chunkRow(page: string, input: number, cached: number, output: number) {
  const cost = ((input - cached) * PRICES.input + cached * PRICES.cached_input + output * PRICES.output) / 1e6
  return {
    page,
    calls: 1,
    cache_hits: 0,
    skipped: 0,
    errors: 0,
    input_tokens: input,
    cached_input_tokens: cached,
    uncached_input_tokens: input - cached,
    output_tokens: output,
    cost_usd: Math.round(cost * 1e6) / 1e6,
    saved_by_cache_usd: 0,
  }
}

function sumRows(rows: ReturnType<typeof chunkRow>[]) {
  const t = { calls: 0, cache_hits: 0, skipped: 0, errors: 0, input_tokens: 0, cached_input_tokens: 0, uncached_input_tokens: 0, output_tokens: 0, cost_usd: 0, saved_by_cache_usd: 0 }
  for (const r of rows) for (const k of Object.keys(t) as (keyof typeof t)[]) t[k] += r[k]
  t.cost_usd = Math.round(t.cost_usd * 1e6) / 1e6
  return t
}

function zeroCost(max: number, stopped: boolean): NonNullable<AiReview['cost']> {
  return {
    model: 'gpt-4.1',
    prompt_version: 'ai-review-v1',
    prices_per_1m: PRICES,
    pages: [],
    steps: [],
    cache_hits: [],
    totals: { ...sumRows([]), pages: 0, pages_with_ai: 0, avg_cost_per_page_usd: null },
    budget: { max_usd: max, spent_usd: 0, stopped },
    warnings: [],
  }
}

/** The base pairs plus EXTRA, each issue labelled from LABELS; the result's ai_review built from them. */
function reviewed(): CompareResult {
  const pairs: Pair[] = []
  for (const p of base.pairs) {
    pairs.push(clone(p))
    for (const [after, extra] of EXTRA) if (after === key(p)) pairs.push(clone(extra))
  }
  const at = new Map(pairs.map((p, i) => [key(p), i]))
  const ref = (k: string) => at.get(k) ?? -1
  const fill = (t: string | null | undefined) => (t ?? '').replace(/\{(\w+)\}/g, (_, k: string) => `#${ref(k)}`)
  const issues = pairs.map((p, i) => (isIssue(p) ? i : -1)).filter((i) => i >= 0)
  const chunkOf = new Map(issues.map((i, n) => [i, Math.floor(n / CHUNK_ISSUES)]))
  for (const i of issues) {
    const p = pairs[i]
    const s = LABELS[key(p)] ?? { verdict: null, status: 'unreviewed', guard: 'no sample label' }
    p.ai_review = {
      verdict: s.verdict ?? null,
      category: s.verdict ? (s.category ?? null) : null,
      severity: s.verdict === 'real_issue' ? (s.severity ?? null) : null,
      confidence: s.verdict ? (s.confidence ?? null) : null,
      related: (s.rel ?? []).map(ref).filter((j) => j >= 0),
      reason: fill(s.reason),
      status: s.status ?? 'reviewed',
      chunk: chunkOf.get(i) ?? null,
      model: s.model ?? null,
      guard: s.guard ? fill(s.guard) : null,
    }
  }
  const nChunks = Math.ceil(issues.length / CHUNK_ISSUES)
  const chunks = Array.from({ length: nChunks }, (_, ci) => {
    const mine = issues.slice(ci * CHUNK_ISSUES, (ci + 1) * CHUNK_ISSUES)
    return {
      chunk: ci,
      pairs: [mine[0], mine[mine.length - 1]] as [number, number],
      issues: mine.length,
      context: 2 * mine.length - 3,
      chars: 9412 - 1310 * ci,
      status: 'reviewed',
      error: null,
      responses: [],
    }
  })
  const rows = [chunkRow('chunk 1/2', 6420, 0, 1180), chunkRow('chunk 2/2', 5910, 2048, 1040)].slice(0, nChunks)
  const totals = sumRows(rows)
  const unlabelled = issues.filter((i) => pairs[i].ai_review?.verdict == null)
  const rejections: ReviewRejection[] = [
    ...issues
      .filter((i) => pairs[i].ai_review?.status === 'downgraded')
      .map((i) => ({ kind: 'guard', pair: i, chunk: pairs[i].ai_review!.chunk, why: pairs[i].ai_review!.guard ?? '', model: pairs[i].ai_review!.model ?? undefined })),
    { kind: 'related', pair: ref('L92'), chunk: chunkOf.get(ref('L92')) ?? null, why: 'related pairs not shown to the model dropped: [3]' },
    ...(unlabelled.length
      ? [{ kind: 'missing', pair: null, chunk: chunkOf.get(unlabelled[0]) ?? null, why: `the model returned no label for pairs [${unlabelled.join(', ')}]` }]
      : []),
  ]
  const counts = countsOf(pairs)
  const nUnrev = counts.verdict?.unreviewed ?? 0
  const ai_review: AiReview = {
    enabled: true,
    status: nUnrev ? 'partial' : 'reviewed',
    model: 'gpt-4.1',
    prompt_version: 'ai-review-v1',
    prices_per_1m: PRICES,
    max_cost_usd: 1.0,
    chunk_chars: 24000,
    chunk_issues: CHUNK_ISSUES,
    min_confidence: 0.6,
    use_cache: true,
    right_kind: 'web',
    issues: issues.length,
    reviewed: issues.length - nUnrev,
    unreviewed: nUnrev,
    calls: rows.length,
    counts,
    rejections,
    chunks,
    fallbacks: [],
    budget_stopped: false,
    seconds: 14.6,
    cost: {
      model: 'gpt-4.1',
      prompt_version: 'ai-review-v1',
      prices_per_1m: PRICES,
      pages: rows,
      steps: [{ step: 'review', ...totals }],
      cache_hits: [],
      totals: { ...totals, pages: rows.length, pages_with_ai: rows.length, avg_cost_per_page_usd: Math.round((totals.cost_usd / rows.length) * 1e6) / 1e6 },
      budget: { max_usd: 1.0, spent_usd: totals.cost_usd, stopped: false },
      warnings: [],
    },
  }
  return { ...clone(base), pairs, summary: summaryOf(pairs), ai_review }
}

/** The default sample: document vs web page, AI review "partial" (one pair the model left unlabelled). */
export const mockResult: CompareResult = reviewed()

/** The same result with the AI review off: {enabled: false} and no pair labels. */
function off(r: CompareResult): CompareResult {
  const out = clone(r)
  for (const p of out.pairs) delete p.ai_review
  out.ai_review = { enabled: false }
  return out
}

/** Document vs document: no scrape, no "other page" pairs; every issue reviewed. */
function docs(): CompareResult {
  const r = clone(mockResult)
  delete r.scrape
  delete r.notes
  r.right = { label: 'Annual Report 2025 - Draft 21.docx', kind: 'doc', blocks: 28, chars: 1402, role: 'checked' }
  for (const p of r.pairs) {
    delete p.maybe_elsewhere
    delete p.reason
    delete p.excerpt
    const a = p.ai_review
    if (!a) continue
    if (a.category === 'other_page' || a.verdict == null) {
      Object.assign(a, {
        verdict: 'real_issue',
        category: 'missing',
        severity: a.verdict == null ? 'medium' : 'high',
        confidence: 0.9,
        reason: 'This approved paragraph is not in the draft being checked.',
        status: 'reviewed',
        model: null,
        guard: null,
      } satisfies Partial<PairReview>)
    }
  }
  const counts = countsOf(r.pairs)
  r.ai_review = {
    ...r.ai_review!,
    status: 'reviewed',
    right_kind: 'doc',
    reviewed: r.ai_review!.issues,
    unreviewed: 0,
    counts,
    rejections: (r.ai_review!.rejections ?? []).filter((x) => x.kind !== 'missing'),
  }
  return r
}

/**
 * Document vs document, nearly identical (like Draft 20 vs 21): two changed figures, everything else the same.
 * Similarity rounds to 100%, which the headline must not show while there are differences.
 */
function near(): CompareResult {
  const r = docs()
  const changed = r.pairs.filter((p) => p.status === 'changed').slice(0, 2)
  r.pairs = r.pairs.filter((p) => p.status === 'same' || changed.includes(p))
  for (const p of changed)
    p.ai_review = {
      ...(p.ai_review ?? { related: [], chunk: 0, model: null, guard: null }),
      verdict: 'real_issue',
      category: 'number_changed',
      severity: 'high',
      confidence: 1,
      reason: 'A figure differs between the two drafts.',
      status: 'reviewed',
      model: null,
      guard: null,
    } as PairReview
  r.summary = summaryOf(r.pairs)
  r.similarity = { overall: 99.97, blocks_matched_pct: 100, approved_coverage_pct: 99.98, approved_coverage_confirmed_pct: 99.96, extra_on_checked_pct: 0.02 }
  r.ai_review = { ...r.ai_review!, issues: 2, reviewed: 2, unreviewed: 0, counts: countsOf(r.pairs), rejections: [], seconds: 3.2 }
  return r
}

/** Every issue left unreviewed, for the budget / no-key cases. */
function unreviewedAll(r: CompareResult, status: string, why: string, max: number): CompareResult {
  const out = clone(r)
  for (const p of out.pairs)
    if (p.ai_review) p.ai_review = { verdict: null, category: null, severity: null, confidence: null, related: [], reason: '', status: 'unreviewed', chunk: p.ai_review.chunk, model: null, guard: why }
  const chunks = (out.ai_review?.chunks ?? []).map((c) => ({ ...c, status: status === 'skipped-budget' ? 'skipped-budget' : 'error', error: why }))
  out.ai_review = {
    ...out.ai_review!,
    status,
    max_cost_usd: max,
    reviewed: 0,
    unreviewed: out.ai_review?.issues ?? 0,
    calls: 0,
    counts: countsOf(out.pairs),
    rejections: [],
    chunks,
    fallbacks: chunks.map((_, i) => `chunk ${i + 1}/${chunks.length}: ${why}`),
    budget_stopped: status === 'skipped-budget',
    cost: zeroCost(max, status === 'skipped-budget'),
  }
  return out
}

/**
 * Samples by name (?mock=1&variant=…): default (web, partial) · docs (reviewed) · near (docs, 2 changed figures,
 * similarity ≥ 99.95) · off · crash (backend error:
 * only enabled/status/fallbacks) · fallback (no OpenAI client) · budget (skipped-budget) · noissues · legacy (no
 * ai_review key at all).
 */
export function mockVariant(name: string | null): CompareResult {
  switch (name) {
    case 'docs':
      return docs()
    case 'near':
      return near()
    case 'off':
      return off(mockResult)
    case 'crash': {
      const r = off(mockResult)
      r.ai_review = { enabled: true, status: 'fallback', fallbacks: ['AI review failed: RuntimeError: connection reset by peer'] }
      return r
    }
    case 'fallback':
      return unreviewedAll(mockResult, 'fallback', 'no OpenAI client: OPENAI_API_KEY is not set', 1.0)
    case 'budget':
      return unreviewedAll(mockResult, 'skipped-budget', 'budget reached before this chunk', 0.01)
    case 'noissues': {
      const r = off(mockResult)
      r.pairs = r.pairs.filter((p) => p.status === 'same')
      r.summary = summaryOf(r.pairs)
      r.ai_review = {
        enabled: true,
        status: 'no_issues',
        model: 'gpt-4.1',
        prompt_version: 'ai-review-v1',
        prices_per_1m: PRICES,
        max_cost_usd: 1.0,
        right_kind: 'web',
        issues: 0,
        reviewed: 0,
        unreviewed: 0,
        calls: 0,
        counts: countsOf([]),
        rejections: [],
        chunks: [],
        fallbacks: [],
        budget_stopped: false,
        cost: zeroCost(1.0, false),
      }
      return r
    }
    case 'legacy': {
      const r = off(mockResult)
      delete r.ai_review
      return r
    }
    default:
      return mockResult
  }
}

/** What Compare returns in mock mode: follows the mode and the AI review switch. */
export function mockFor(mode: 'docs' | 'url', review: boolean): CompareResult {
  const r = mode === 'docs' ? docs() : mockResult
  return review ? clone(r) : off(r)
}

/** /api/config in mock mode. */
export const MOCK_CONFIG: AppConfig = {
  ai: { default: false, model: 'gpt-4.1', models: ['gpt-4.1', 'gpt-4.1-mini'], has_key: true, max_cost_usd: 2.0 },
  ai_review: {
    default: true,
    model: 'gpt-4.1',
    models: ['gpt-4.1', 'gpt-4.1-mini'],
    has_key: true,
    max_cost_usd: 1.0,
    chunk_chars: 24000,
    chunk_issues: 40,
    prompt_version: 'ai-review-v1',
  },
}
