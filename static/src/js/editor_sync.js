const channel = new BroadcastChannel('qweb_live_sync');

// ==========================================
// 1. Logic for Screen 2 (Preview Window)
// ==========================================
if (window.location.pathname === '/live_qweb/preview_page') {
    channel.onmessage = (event) => {
        const data = event.data;
        const iframe = document.getElementById('pdf_iframe');
        const errorBox = document.getElementById('error_box');
        const spinner = document.getElementById('loading_spinner');

        if (data.action === 'loading') {
            spinner.classList.remove('hidden');
            errorBox.classList.add('hidden');
            iframe.classList.add('hidden');
        } 
        else if (data.action === 'render_success') {
            spinner.classList.add('hidden');
            iframe.classList.remove('hidden');
            
            if (data.render_mode === 'html') {
                iframe.src = "about:blank"; 
                setTimeout(() => {
                    const doc = iframe.contentWindow.document;
                    doc.open();
                    const whitePaperStyle = `
                        <style>
                            html, body { background-color: #ffffff !important; }
                            .article, .page { background-color: #ffffff !important; padding: 20px; margin: 0 auto; max-width: 100%; box-sizing: border-box; }
                        </style>
                    `;
                    doc.write(whitePaperStyle + data.html_content);
                    doc.close();
                }, 50); 
            } else {
                iframe.src = 'data:application/pdf;base64,' + data.content_base64;
            }
        } 
        else if (data.action === 'render_error') {
            spinner.classList.add('hidden');
            errorBox.classList.remove('hidden');
            errorBox.innerHTML = `
                <h3 style="color: #1e1e1e; margin-top: 0;">Rendering Error!</h3>
                <p><strong>Message:</strong> ${data.message}</p>
                <div style="background: #fff; color: #1e1e1e; padding: 15px; overflow-x: auto; font-family: monospace; font-size: 12px; border-radius: 5px; white-space: pre-wrap; text-align: left;">
                    ${data.traceback || 'No traceback provided from backend'}
                </div>
            `;
        }
    };
}
// ==========================================
// 2. Logic for Screen 1 (Editor Window)
// ==========================================
else {
    const saveState = (reportName, recordSearch, turboMode) => {
        localStorage.setItem('lq_report_name', reportName);
        if(recordSearch) localStorage.setItem('lq_record_search', recordSearch);
        localStorage.setItem('lq_turbo_mode', turboMode);

        const langSelect = document.getElementById('lq_lang_select');
        if(langSelect) localStorage.setItem('lq_lang', langSelect.value);
    };

    const loadState = () => {
        return {
            reportName: localStorage.getItem('lq_report_name') || 'account.report_invoice',
            recordSearch: localStorage.getItem('lq_record_search') || '',
            turboMode: localStorage.getItem('lq_turbo_mode') !== 'false'
        };
    };

    const saveSnapshot = (viewId, xmlCode) => {
        if (!viewId || !xmlCode) return;

        const key = `lq_snapshots_${viewId}`;
        let snapshots = JSON.parse(localStorage.getItem(key) || '[]');

        if (snapshots.length > 0 && snapshots[0].code === xmlCode) return;

        const now = new Date();
        snapshots.unshift({
            id: now.getTime(),
            time: now.toLocaleTimeString(),
            code: xmlCode
        });

        if (snapshots.length > 15) snapshots.pop();

        localStorage.setItem(key, JSON.stringify(snapshots));
    };

    const openDiffViewer = (oldCode) => {

        if (!window.Diff) {
            alert("Diff library not loaded yet. Try again.");
            return;
        }

        const aceEditorEl = document.querySelector('.ace_editor');
        let currentCode = '';

        if (aceEditorEl && typeof ace !== 'undefined') {
            currentCode = ace.edit(aceEditorEl).getValue();
        } else {
            const archField = document.querySelector('textarea[name="arch"]');
            if (archField) currentCode = archField.value;
        }

        const diff = Diff.diffLines(currentCode, oldCode);

        let html = '';
        let added = 0;
        let removed = 0;

        diff.forEach(part => {

            if (part.added) added += (part.value.match(/\n/g) || []).length;
            if (part.removed) removed += (part.value.match(/\n/g) || []).length;

            const bg =
                part.added ? '#d4edda' :
                part.removed ? '#f8d7da' :
                'transparent';

            const prefix =
                part.added ? '+ ' :
                part.removed ? '- ' :
                '  ';

            html += `
                <div style="background:${bg}; white-space:pre-wrap;">
                    ${prefix}${part.value.replace(/</g, '&lt;')}
                </div>
            `;
        });

        document.getElementById('lq_diff_content').innerHTML =
            `<div style="margin-bottom: 15px; padding: 10px 15px; background: #ffffff; border: 1px solid #dee2e6; border-radius: 4px; font-family: -apple-system, BlinkMacSystemFont, Arial, sans-serif; display: flex; gap: 15px;">
                <span style="color: #28a745; font-weight: bold;">+ ${added} Lines Added</span>
                <span style="color: #dc3545; font-weight: bold;">- ${removed} Lines Removed</span>
            </div>` + html;

        document.getElementById('lq_diff_modal').style.display = 'flex';

        document.getElementById('lq_confirm_restore').onclick = () => {

            if (aceEditorEl && typeof ace !== 'undefined') {
                ace.edit(aceEditorEl).setValue(oldCode, -1);
            } else {
                const archField = document.querySelector('textarea[name="arch"]');
                if (archField) archField.value = oldCode;
            }

            document.getElementById('lq_diff_modal').style.display = 'none';
            document.getElementById('lq_history_modal').style.display = 'none';
        };

        document.getElementById('lq_cancel_diff').onclick =
        document.getElementById('lq_close_diff').onclick = () => {
            document.getElementById('lq_diff_modal').style.display = 'none';
        };
    };

    const openHistory = () => {
        const viewId = new URLSearchParams(window.location.hash.substring(1)).get('id');
        const key = `lq_snapshots_${viewId}`;
        const snapshots = JSON.parse(localStorage.getItem(key) || '[]');

        const modal = document.getElementById('lq_history_modal');
        const listContainer = document.getElementById('lq_history_list');
        modal.style.display = 'flex';

        if (snapshots.length === 0) {
            listContainer.innerHTML = '<div style="text-align:center; padding:20px; color: #6c757d;">No history saved yet.<br><small>Save your code to create a snapshot.</small></div>';
            return;
        }

        let currentCode = '';
        const aceEditorEl = document.querySelector('.ace_editor');
        if (aceEditorEl && typeof ace !== 'undefined') {
            currentCode = ace.edit(aceEditorEl).getValue();
        } else {
            const archField = document.querySelector('textarea[name="arch"]');
            if (archField) currentCode = archField.value;
        }

        let html = '';
        snapshots.forEach((snap, index) => {
            
            // 🌟 2. คำนวณความต่าง (Diff Summary) เพื่อโชว์ป้าย Badge ด้านนอก
            let diffSummaryHtml = '';
            if (window.Diff) {
                const diff = Diff.diffLines(currentCode, snap.code);
                let added = 0;
                let removed = 0;
                
                diff.forEach(part => {
                    // ใช้ part.count ของ library นับบรรทัดให้เลย แม่นยำกว่าการตัด \n
                    if (part.added) added += part.count;
                    if (part.removed) removed += part.count;
                });

                if (added === 0 && removed === 0) {
                    diffSummaryHtml = `<span style="color: #6c757d; font-style: italic;">No changes (Current)</span>`;
                } else {
                    diffSummaryHtml = `
                        ${added > 0 ? `<span style="color: #155724; background: #d4edda; border: 1px solid #c3e6cb; padding: 2px 6px; border-radius: 3px;">+${added} lines</span>` : ''}
                        ${removed > 0 ? `<span style="color: #721c24; background: #f8d7da; border: 1px solid #f5c6cb; padding: 2px 6px; border-radius: 3px;">-${removed} lines</span>` : ''}
                    `;
                }
            } else {
                diffSummaryHtml = `<span style="color: #6c757d;">Snapshot ID: ${snap.id}</span>`;
            }

            // 🌟 3. วาด UI พร้อมเอาป้าย Badge ไปแปะ
            html += `
                <div style="background: #f8f9fa; padding: 12px; border-radius: 4px; margin-bottom: 8px; border: 1px solid #dee2e6; display: flex; justify-content: space-between; align-items: center;">
                    <div>
                        <div style="color: #212529; font-weight: bold; margin-bottom: 6px;">⏱️ ${snap.time} ${index === 0 ? '<span style="color:#28a745; font-size:10px; margin-left:5px;">(Latest)</span>' : ''}</div>
                        <div style="font-size: 11px; font-family: monospace; display: flex; gap: 6px; align-items: center;">
                            ${diffSummaryHtml}
                        </div>
                    </div>
                    <button class="lq-view-diff-btn" data-code="${encodeURIComponent(snap.code)}" style="background: #ffffff; color: #017e84; border: 1px solid #017e84; padding: 6px 12px; border-radius: 4px; cursor: pointer; font-size: 12px; font-weight: bold; transition: all 0.2s;" onmouseover="this.style.background='#eaf4f4'; this.style.color='#01696e'; this.style.borderColor='#01696e';" onmouseout="this.style.background='#ffffff'; this.style.color='#017e84'; this.style.borderColor='#017e84';">
                        View Diff
                    </button>
                </div>
            `;
        });

        listContainer.innerHTML = html;

        document.querySelectorAll('.lq-view-diff-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const oldCode = decodeURIComponent(this.getAttribute('data-code'));
                openDiffViewer(oldCode);
            });
        });
    };
    
    const fetchRecords = async (reportName, searchTerm = '') => {
        const dataList = document.getElementById('lq_record_list');
        const searchInput = document.getElementById('lq_record_search');
        if (!dataList || !searchInput) return;
        try {
            searchInput.placeholder = 'Fetching smart records...';
            const response = await fetch('/live_qweb/api/get_records', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ jsonrpc: "2.0", method: "call", params: { report_name: reportName, search_term: searchTerm } })
            });
            const result = (await response.json()).result;
            if (result && result.status === 'success') {
                dataList.innerHTML = ''; 
                result.records.forEach(rec => {
                    const option = document.createElement('option');
                    option.value = `${rec.id} | ${rec.name}`;
                    dataList.appendChild(option);
                });
                searchInput.placeholder = `Search in ${result.model}...`;
            } else { searchInput.placeholder = '❌ Record not found'; }
        } catch (e) { searchInput.placeholder = '❌ Connection error'; }
    };

    const inspectRecord = async () => {
        const reportName = document.getElementById('lq_report_name').value;
        const searchValue = document.getElementById('lq_record_search').value;
        const recordId = searchValue.split(' | ')[0].trim();
        if (!reportName || !recordId || isNaN(recordId)) { alert('⚠️ Please select a valid record first!'); return; }
        const modal = document.getElementById('lq_inspect_modal');
        const content = document.getElementById('lq_inspect_content');
        const modelNameSpan = document.getElementById('lq_inspect_model_name');
        modal.style.display = 'flex';
        content.innerHTML = '<div style="text-align:center; padding: 30px; color: #94a3b8;">⏳ Extracting variables...</div>';
        try {
            const response = await fetch('/live_qweb/api/inspect', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ jsonrpc: "2.0", method: "call", params: { report_name: reportName, record_id: recordId } })
            });
            const result = (await response.json()).result;
            if (result && result.status === 'success') {
                modelNameSpan.innerText = result.model;
                let html = '<table style="width: 100%; border-collapse: collapse; text-align: left;"><thead><tr style="border-bottom: 2px solid #dee2e6; color: #495057;"><th style="padding: 10px;">Field Name <span style="font-size: 10px; font-weight: normal; color: #6c757d;">(Key)</span></th><th style="padding: 10px;">Value <span style="font-size: 10px; font-weight: normal; color: #6c757d;">(Data)</span></th></tr></thead><tbody id="lq_inspect_tbody">';
                const keys = Object.keys(result.data).sort();
                keys.forEach(key => {
                    const val = result.data[key];
                    const isMuted = val === 'False / Empty';
                    html += `<tr style="border-bottom: 1px solid #e9ecef; transition: background 0.2s;" onmouseover="this.style.background='#f8f9fa'" onmouseout="this.style.background='transparent'">
                        <td style="padding: 10px; color: #017e84; font-weight: bold; width: 40%; word-break: break-all;">${key}</td>
                        <td style="padding: 10px; word-break: break-all; color: ${isMuted ? '#adb5bd' : '#212529'}; font-style: ${isMuted ? 'italic' : 'normal'};">${val}</td>
                    </tr>`;
                });
                html += '</tbody></table>';
                content.innerHTML = html;
            } else { 
                content.innerHTML = `<div style="color: #dc3545; padding: 20px;">❌ Error: ${result ? result.message : 'Unknown Error'}</div>`; 
            }
        } catch (e) { content.innerHTML = `<div style="color: #ef4444; padding: 20px;">❌ Connection Error</div>`; }
    };

    const fetchLanguages = async () => {
        try {
            const response = await fetch('/live_qweb/api/get_languages', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ jsonrpc: "2.0", method: "call", params: {} })
            });
            const result = (await response.json()).result;
            
            if (result && result.status === 'success') {
                const langSelect = document.getElementById('lq_lang_select');
                if (!langSelect) return;
                
                // อย่าเคลียร์ทิ้งหมด! ให้เหลือ option default ไว้
                langSelect.innerHTML = '<option value="">Default System Language</option>'; 
                
                // โหลดค่าภาษาที่เคยเซฟไว้ในเครื่อง (ถ้ามี)
                const savedLang = localStorage.getItem('lq_lang') || result.user_lang;

                result.languages.forEach(l => {
                    const option = document.createElement('option');
                    option.value = l.code;
                    option.innerText = l.name;
                    if (l.code === savedLang) option.selected = true; // เลือกภาษาที่เคยเซฟไว้
                    langSelect.appendChild(option);
                });
            }
        } catch (e) {
            console.error("Live QWeb: Could not load languages");
        }
    };

    const triggerPdfUpdate = async () => {
        const floatingPanel = document.getElementById('qweb-live-panel');
        if (!floatingPanel) return;
        const btn = document.getElementById('lq_btn_render');
        const statusDot = document.getElementById('lq_status_dot');
        const isTurbo = document.getElementById('lq_turbo_toggle').checked;
        if (btn) btn.innerText = isTurbo ? "⚡ Rendering Turbo..." : "⏳ Updating PDF...";
        if (statusDot) statusDot.style.background = "#f39c12";

        let xmlCode = '';
        const aceEditorEl = document.querySelector('.ace_editor');
        if (aceEditorEl && typeof ace !== 'undefined') {
            xmlCode = ace.edit(aceEditorEl).getValue();
        } else {
            const archField = document.querySelector('textarea[name="arch"]');
            if (archField) xmlCode = archField.value;
        }

        const reportName = document.getElementById('lq_report_name').value;
        const searchValue = document.getElementById('lq_record_search').value;
        const recordId = searchValue.split(' | ')[0].trim();
        const viewId = new URLSearchParams(window.location.hash.substring(1)).get('id');
        
        // 🌟 ดึงค่าภาษาที่เลือกอยู่
        const selectedLang = document.getElementById('lq_lang_select') ? document.getElementById('lq_lang_select').value : false;

        saveState(reportName, searchValue, isTurbo);

        if (!xmlCode || !reportName || !recordId || !viewId || isNaN(recordId)) {
            if (btn) btn.innerText = isTurbo ? "⚡ Force Update (Turbo)" : "🚀 Force Update (PDF)";
            if (statusDot) statusDot.style.background = "#e74c3c";
            return;
        }

        saveSnapshot(viewId, xmlCode);
        channel.postMessage({ action: 'loading' });
        
        try {
            const response = await fetch('/live_qweb/api/render', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    jsonrpc: "2.0", method: "call",
                    // 🌟 ส่งค่า lang ไปให้ Python ด้วย!
                    params: { view_id: viewId, xml_code: xmlCode, record_id: recordId, report_name: reportName, render_mode: isTurbo ? 'html' : 'pdf', lang: selectedLang }
                })
            });
            const result = (await response.json()).result;
            if (result && result.status === 'success') {
                channel.postMessage({ action: 'render_success', content_base64: result.content_base64, html_content: result.html_content, render_mode: result.render_mode });
                if (statusDot) statusDot.style.background = "#2ecc71";
            } else {
                channel.postMessage({ action: 'render_error', message: result ? result.message : 'Error', traceback: result ? result.traceback : '' });
                if (statusDot) statusDot.style.background = "#e74c3c";
            }
        } catch (err) {
            channel.postMessage({ action: 'render_error', message: err.message, traceback: err.stack });
            if (statusDot) statusDot.style.background = "#e74c3c";
        }
        if (btn) btn.innerText = isTurbo ? "⚡ Force Update (Turbo)" : "🚀 Force Update (PDF)";
    };

    document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
            if (document.getElementById('qweb-live-panel')) {
                e.preventDefault();
                setTimeout(triggerPdfUpdate, 300);
            }
        }
    });

    document.addEventListener('click', (e) => {
        if ((e.target.closest('.o_form_button_save') || e.target.closest('.fa-cloud-upload')) && document.getElementById('qweb-live-panel')) {
            setTimeout(triggerPdfUpdate, 300);
        }
    });

    setInterval(() => {
        const isViewPage = window.location.hash.includes('model=ir.ui.view') && window.location.hash.includes('view_type=form');
        const floatingPanel = document.getElementById('qweb-live-panel');

        if (isViewPage && !floatingPanel) {
            const saved = loadState();

            if (!window.Diff) {
                const script = document.createElement('script');
                script.src = "https://cdnjs.cloudflare.com/ajax/libs/jsdiff/5.1.0/diff.min.js";
                script.onload = () => console.log("Diff loaded");
                document.head.appendChild(script);
            }
            
            const htmlToInject = `
                <div id="lq_inspect_modal" style="display: none; position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.4); z-index: 10000; justify-content: center; align-items: center; backdrop-filter: blur(2px);">
                    <div style="background: #ffffff; width: 650px; max-width: 90%; max-height: 80vh; border-radius: 6px; border: 1px solid #dee2e6; display: flex; flex-direction: column; box-shadow: 0 10px 30px rgba(0,0,0,0.15); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;">
                        <div style="padding: 15px 20px; border-bottom: 1px solid #dee2e6; display: flex; justify-content: space-between; align-items: center; background: #f8f9fa; border-radius: 6px 6px 0 0;">
                            <h3 style="margin: 0; color: #212529; font-size: 16px; font-weight: bold;">🔍 Data Inspector: <span id="lq_inspect_model_name" style="color: #017e84; font-weight: normal;"></span></h3>
                            <button id="lq_btn_close_inspect" style="background: none; border: none; color: #6c757d; font-size: 24px; cursor: pointer; line-height: 1; padding: 0;" onmouseover="this.style.color='#dc3545'" onmouseout="this.style.color='#6c757d'">&times;</button>
                        </div>
                        <div style="padding: 15px 20px; border-bottom: 1px solid #dee2e6; background: #ffffff;">
                             <input type="text" id="lq_inspect_filter" placeholder="Filter variables (e.g., partner_id)..." style="width: 100%; box-sizing: border-box; background: #ffffff; color: #495057; padding: 8px 12px; border-radius: 4px; border: 1px solid #ced4da; outline: none; font-size: 13px; transition: border-color 0.2s;" onfocus="this.style.borderColor='#80bdff'; this.style.boxShadow='0 0 0 0.2rem rgba(0,123,255,.25)'" onblur="this.style.borderColor='#ced4da'; this.style.boxShadow='none'">
                        </div>
                        <div id="lq_inspect_content" style="padding: 10px 20px; overflow-y: auto; flex-grow: 1; color: #212529; font-family: monospace; font-size: 13px;"></div>
                    </div>
                </div>

                <div id="lq_history_modal" style="display: none; position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.4); z-index: 10000; justify-content: center; align-items: center; backdrop-filter: blur(2px);">
                    <div style="background: #ffffff; width: 500px; max-width: 90%; max-height: 80vh; border-radius: 6px; border: 1px solid #dee2e6; display: flex; flex-direction: column; box-shadow: 0 10px 30px rgba(0,0,0,0.15); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;">
                        <div style="padding: 15px 20px; border-bottom: 1px solid #dee2e6; display: flex; justify-content: space-between; align-items: center; background: #f8f9fa; border-radius: 6px 6px 0 0;">
                            <h3 style="margin: 0; color: #212529; font-size: 16px; font-weight: bold;">⏱️ Code Snapshots</h3>
                            <button id="lq_btn_close_history" style="background: none; border: none; color: #6c757d; font-size: 24px; cursor: pointer; line-height: 1; padding: 0;" onmouseover="this.style.color='#dc3545'" onmouseout="this.style.color='#6c757d'">&times;</button>
                        </div>
                        <div id="lq_history_list" style="padding: 15px 20px; overflow-y: auto; flex-grow: 1; color: #212529; font-family: sans-serif;"></div>
                    </div>
                </div>
            
                <div id="lq_diff_modal" style="display:none; position:fixed; top: 0; left: 0; width: 100vw; height: 100vh; background:rgba(0,0,0,0.4); z-index:10001; justify-content:center; align-items:center; backdrop-filter: blur(2px);">
                    <div style="background:#ffffff; width:900px; max-width:95%; max-height:85vh; display:flex; flex-direction:column; border-radius:6px; border:1px solid #dee2e6; box-shadow: 0 10px 30px rgba(0,0,0,0.15); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;">
                        
                        <div style="padding: 15px 20px; border-bottom: 1px solid #dee2e6; display: flex; justify-content: space-between; align-items: center; background: #f8f9fa; border-radius: 6px 6px 0 0;">
                            <h3 style="margin: 0; color: #212529; font-size: 16px; font-weight: bold;">🔍 Snapshot Diff Preview</h3>
                            <button id="lq_close_diff" style="background: none; border: none; color: #6c757d; font-size: 24px; cursor: pointer; line-height: 1; padding: 0;" onmouseover="this.style.color='#dc3545'" onmouseout="this.style.color='#6c757d'">&times;</button>
                        </div>

                        <div id="lq_diff_content" style="flex-grow:1; overflow:auto; font-family:monospace; font-size:12px; padding:15px; background:#f8f9fa; color: #212529;"></div>

                        <div style="padding: 15px 20px; border-top: 1px solid #dee2e6; display: flex; justify-content: flex-end; gap: 10px; background: #ffffff; border-radius: 0 0 6px 6px;">
                            <button id="lq_cancel_diff" style="background: #ffffff; color: #495057; border: 1px solid #ced4da; padding: 8px 16px; border-radius: 4px; cursor: pointer; font-size: 13px; font-weight: bold; transition: all 0.2s;" onmouseover="this.style.background='#e9ecef'" onmouseout="this.style.background='#ffffff'">
                                Cancel
                            </button>
                            <button id="lq_confirm_restore" style="background: #017e84; color: white; border: 1px solid #01696e; padding: 8px 16px; border-radius: 4px; cursor: pointer; font-weight: bold; font-size: 13px; transition: background 0.2s, transform 0.1s;" onmouseover="this.style.background='#01696e'" onmouseout="this.style.background='#017e84'" onmousedown="this.style.transform='scale(0.98)'" onmouseup="this.style.transform='scale(1)'">
                                ⚡ Restore This Version
                            </button>
                        </div>
                    </div>
                </div>

                <div id="qweb-live-panel" style="position: fixed; bottom: 30px; right: 30px; background: #ffffff; border: 1px solid #ced4da; color: #212529; padding: 18px; border-radius: 6px; z-index: 9999; box-shadow: 0 10px 30px rgba(0,0,0,0.1); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; width: 320px; transition: all 0.3s ease;">
                    
                    <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e9ecef; padding-bottom: 12px; margin-bottom: 15px;">
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <div id="lq_status_dot" style="width: 10px; height: 10px; border-radius: 50%; background: #6c757d; transition: background 0.3s;"></div>
                            <h4 style="margin: 0; font-size: 14px; color: #212529; font-weight: bold;">Live PDF Setup</h4>
                        </div>
                        <div style="display: flex; gap: 12px;">
                            <button id="lq_btn_history_toggle" title="Time Machine History" style="background: none; border: none; color: #017e84; cursor: pointer; font-size: 16px; padding: 0; line-height: 1; transition: transform 0.2s;" onmouseover="this.style.transform='scale(1.1)'" onmouseout="this.style.transform='scale(1)'">⏱️</button>
                            <button id="lq_btn_toggle" title="Minimize" style="background: none; border: none; color: #6c757d; cursor: pointer; font-size: 16px; padding: 0; line-height: 1; transition: color 0.2s;" onmouseover="this.style.color='#212529'" onmouseout="this.style.color='#6c757d'">➖</button>
                        </div>
                    </div>
                    
                    <div id="lq_panel_body">
                        <div style="margin-bottom: 12px;">
                            <label style="font-size: 11px; font-weight: bold; color: #495057; display: block; margin-bottom: 4px;">TARGET REPORT (KEY)</label>
                            <input type="text" id="lq_report_name" style="width: 100%; box-sizing: border-box; background: #ffffff; color: #212529; padding: 8px 10px; border-radius: 4px; border: 1px solid #ced4da; outline: none; font-size: 13px; transition: border-color 0.2s;" onfocus="this.style.borderColor='#80bdff'; this.style.boxShadow='0 0 0 0.2rem rgba(0,123,255,.25)'" onblur="this.style.borderColor='#ced4da'; this.style.boxShadow='none'" value="${saved.reportName}">
                        </div>
                        
                        <div style="margin-bottom: 12px;">
                            <label style="font-size: 11px; font-weight: bold; color: #495057; display: block; margin-bottom: 4px;">SELECT RECORD TO TEST</label>
                            <div style="display: flex; gap: 6px;">
                                <input type="text" id="lq_record_search" list="lq_record_list" style="flex-grow: 1; box-sizing: border-box; background: #ffffff; color: #212529; padding: 8px 10px; border-radius: 4px; border: 1px solid #ced4da; outline: none; font-size: 13px; transition: border-color 0.2s;" onfocus="this.style.borderColor='#80bdff'; this.style.boxShadow='0 0 0 0.2rem rgba(0,123,255,.25)'" onblur="this.style.borderColor='#ced4da'; this.style.boxShadow='none'" value="${saved.recordSearch}" placeholder="Type to search...">
                                <button type="button" id="lq_btn_inspect" title="Inspect Record Variables" style="background: #e9ecef; color: #495057; border: 1px solid #ced4da; border-radius: 4px; padding: 0 12px; cursor: pointer; font-size: 14px; transition: background 0.2s;" onmouseover="this.style.background='#dde2e6'" onmouseout="this.style.background='#e9ecef'">🔍</button>
                            </div>
                            <datalist id="lq_record_list"></datalist>
                        </div>

                        <div style="margin-bottom: 16px;">
                            <label style="font-size: 11px; font-weight: bold; color: #495057; display: block; margin-bottom: 4px;">LANGUAGE</label>
                            <select id="lq_lang_select" style="width: 100%; box-sizing: border-box; background: #ffffff; color: #212529; padding: 8px 10px; border-radius: 4px; border: 1px solid #ced4da; outline: none; font-size: 13px; cursor: pointer; transition: border-color 0.2s;" onfocus="this.style.borderColor='#80bdff'; this.style.boxShadow='0 0 0 0.2rem rgba(0,123,255,.25)'" onblur="this.style.borderColor='#ced4da'; this.style.boxShadow='none'">
                                <option value="">Default System Language</option>
                            </select>
                        </div>

                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; background: #f8f9fa; padding: 10px 12px; border-radius: 4px; border: 1px solid #e9ecef;">
                            <label style="font-size: 13px; color: #495057; font-weight: bold; cursor: pointer; display: flex; align-items: center; gap: 6px;" for="lq_turbo_toggle">
                                ⚡ Turbo Mode (HTML)
                            </label>
                            <input type="checkbox" id="lq_turbo_toggle" ${saved.turboMode ? 'checked' : ''} style="cursor: pointer; width: 16px; height: 16px; margin: 0; accent-color: #017e84;">
                        </div>
                        
                        <button id="lq_btn_render" style="width: 100%; padding: 10px; background: #017e84; color: white; border: 1px solid #01696e; border-radius: 4px; cursor: pointer; font-weight: bold; font-size: 13px; transition: background 0.2s, transform 0.1s;" onmouseover="this.style.background='#01696e'" onmouseout="this.style.background='#017e84'" onmousedown="this.style.transform='scale(0.98)'" onmouseup="this.style.transform='scale(1)'">
                            ${saved.turboMode ? '⚡ Force Update (Turbo)' : '🚀 Force Update (PDF)'}
                        </button>
                    </div>
                </div>
            `;
            document.body.insertAdjacentHTML('beforeend', htmlToInject);

            fetchRecords(saved.reportName);
            fetchLanguages(); // 🌟 โหลดภาษาทันทีที่สร้างกล่องเสร็จ

            // 🌟 1. ดักจับเมื่อเปลี่ยนภาษาปุ๊บ ให้อัปเดต PDF ทันที
            document.getElementById('lq_lang_select').addEventListener('change', () => {
                triggerPdfUpdate();
            });

            document.getElementById('lq_btn_inspect').addEventListener('click', inspectRecord);
            document.getElementById('lq_btn_close_inspect').addEventListener('click', () => document.getElementById('lq_inspect_modal').style.display = 'none');
            document.getElementById('lq_inspect_filter').addEventListener('input', (e) => {
                const filterText = e.target.value.toLowerCase();
                document.querySelectorAll('#lq_inspect_tbody tr').forEach(row => {
                    row.style.display = row.cells[0].innerText.toLowerCase().includes(filterText) ? '' : 'none';
                });
            });

            // 🌟 Event สำหรับ Time Machine
            const historyToggleBtn = document.getElementById('lq_btn_history_toggle');
            if (historyToggleBtn) {
                historyToggleBtn.addEventListener('click', openHistory);
            }

            const closeHistoryBtn = document.getElementById('lq_btn_close_history');
            if (closeHistoryBtn) {
                closeHistoryBtn.addEventListener('click', () => {
                    const modal = document.getElementById('lq_history_modal');
                    if (modal) modal.style.display = 'none';
                });
            }

            // ปิด Modal ถ่ากดพื้นที่สีดำข้างนอก
            window.addEventListener('click', (e) => {
                if (e.target.id === 'lq_inspect_modal') e.target.style.display = 'none';
                if (e.target.id === 'lq_history_modal') e.target.style.display = 'none';
            });

            document.getElementById('lq_turbo_toggle').addEventListener('change', (e) => {
                document.getElementById('lq_btn_render').innerText = e.target.checked ? "⚡ Force Update (Turbo)" : "🚀 Force Update (PDF)";
                triggerPdfUpdate();
            });
            document.getElementById('lq_report_name').addEventListener('blur', (e) => {
                if(e.target.value.trim() !== '') fetchRecords(e.target.value.trim());
            });
            let searchTimeout;
            document.getElementById('lq_record_search').addEventListener('input', (e) => {
                clearTimeout(searchTimeout);
                if(e.target.value.includes(' | ')) return; 
                searchTimeout = setTimeout(() => fetchRecords(document.getElementById('lq_report_name').value, e.target.value), 400);
            });
            document.getElementById('lq_btn_toggle').addEventListener('click', () => {
                const body = document.getElementById('lq_panel_body');
                const btn = document.getElementById('lq_btn_toggle');
                if (body.style.display === 'none') { body.style.display = 'block'; btn.innerText = '➖'; } 
                else { body.style.display = 'none'; btn.innerText = '➕'; }
            });
            document.getElementById('lq_btn_render').addEventListener('click', triggerPdfUpdate);
        } 
        else if (!isViewPage && floatingPanel) {
            floatingPanel.remove();
            if (document.getElementById('lq_inspect_modal')) document.getElementById('lq_inspect_modal').remove();
            if (document.getElementById('lq_history_modal')) document.getElementById('lq_history_modal').remove();
        }
    }, 1000);
}