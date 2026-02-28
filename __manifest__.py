{
    'name': 'Live QWeb PDF Preview',
    'version': '16.0.1.1.0',
    'category': 'Hidden/Tools',
    'summary': 'Internal utility for QWeb report development with real-time rendering, data inspection, and visual diff.',
    'description': """
Live QWeb PDF Preview (Internal Edition)
========================================
A development utility designed to streamline the creation and modification of Odoo QWeb reports. 
It provides an integrated environment to test rendering outputs without interrupting the standard workflow.

Key Features:
-------------
* Real-time Rendering: Toggle between native PDF rendering and fast HTML preview for rapid UI adjustments.
* Record Data Inspector: Extract and inspect target record variables directly within the editor interface.
* Local XML Versioning & Visual Diff: Automatically stores recent code snapshots. Includes a built-in visual diff viewer to compare code changes (+ added / - removed lines) before restoring.
* Language Context: Evaluate report layouts across different active system languages.
* Smart Record Selection: Filter and select relevant test records matching the report model.

Note: This module is intended for internal development and testing environments.
    """,
    'author': 'cxsx-9',
    'depends': ['base', 'web'],
    'data': [
        'views/report_action_views.xml',
        'views/editor_template.xml',
    ],
    'assets': {
        'web.assets_backend': [
            'live_qweb_preview/static/src/js/editor_sync.js',
        ],
        'live_qweb_preview.assets_preview': [
            'live_qweb_preview/static/src/js/editor_sync.js',
        ]
    },
    'installable': True,
    'application': False,
    'auto_install': False,
    'license': 'LGPL-3',
}