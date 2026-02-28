# -*- coding: utf-8 -*-
from odoo import http, release
from odoo.http import request
import base64
import traceback

ODOO_VERSION = release.version_info[0]

class LiveQwebController(http.Controller):
    """
    Controller สำหรับ Live QWeb PDF Preview (Internal Edition)
    ออกแบบมาเพื่อให้ง่ายต่อการดูแลรักษา (Maintainable) และรองรับการทำงานข้ามเวอร์ชัน
    """


    # =================================================================================
    # ROUTE 1: HTML UI - หน้าจอสำหรับแสดงผล Preview (จอ 2)
    # =================================================================================
    @http.route('/live_qweb/preview_page', type='http', auth='user')
    def open_preview_page(self, **kwargs):
        return request.render('live_qweb_preview.preview_window_template', {})

    # =================================================================================
    # ROUTE 2: GET LANGUAGES - ดึงภาษาที่มีในระบบ
    # =================================================================================
    @http.route('/live_qweb/api/get_languages', type='json', auth='user')
    def get_languages(self, **kwargs):
        try:
            langs = request.env['res.lang'].sudo().search([('active', '=', True)])
            return {
                'status': 'success',
                'user_lang': request.env.user.lang, # ส่งภาษาตั้งต้นของ User กลับไปเป็นค่า Default
                'languages': [{'code': l.code, 'name': l.name} for l in langs]
            }
        except Exception as e:
            return {'status': 'error', 'message': str(e)}

    # =================================================================================
    # ROUTE 3: RENDER ENGINE - หัวใจหลักในการแปลง XML เป็น HTML / PDF
    # =================================================================================
    @http.route('/live_qweb/api/render', type='json', auth='user')
    def render_live_pdf(self, view_id, xml_code, record_id, report_name, render_mode='pdf', lang=False, **kwargs):
        if not view_id or not record_id:
            return {'status': 'error', 'message': 'Missing View ID or Record ID.'}
        try:
            # 1. สร้าง Savepoint เสมือนเป็น Checkpoint ป้องกันฐานข้อมูลพัง
            request.env.cr.execute('SAVEPOINT live_qweb_preview')
            
            # 2. นำโค้ด XML ล่าสุดที่เพิ่งพิมพ์ ไปยัดใส่ใน Memory ของ View ชั่วคราว
            view = request.env['ir.ui.view'].browse(int(view_id))
            view.arch = xml_code
            
            # 3. เตรียม Context สำหรับการเรนเดอร์ (รองรับการบังคับเปลี่ยนภาษา)
            ReportAction = request.env['ir.actions.report']
            if lang:
                ReportAction = ReportAction.with_context(lang=lang)
            
            # [VERSION UPDATE NOTE]: ใน Odoo 16/17 คำสั่ง _render_qweb_html/pdf จะ return ค่ามาเป็น Tuple (content, type)
            # หากอัปเกรดเป็น Odoo 18+ แล้วเกิด Error ให้เช็กว่า Signature ของฟังก์ชันเหล่านี้เปลี่ยนไปหรือไม่
            if render_mode == 'html':
                if ODOO_VERSION >= 18:
                    # สมมติฐาน: ถ้า Odoo 18 เปลี่ยนฟังก์ชันเรนเดอร์ เราจะดักรอไว้ตรงนี้
                    content, _ = ReportAction._render_qweb_html(report_name, [int(record_id)])
                else:
                    # สำหรับ Odoo 16, 17
                    content, _ = ReportAction._render_qweb_html(report_name, [int(record_id)])
                
                request.env.cr.execute('ROLLBACK TO SAVEPOINT live_qweb_preview')
                return {
                    'status': 'success',
                    'render_mode': 'html',
                    'html_content': content.decode('utf-8')
                }
            else:
                if ODOO_VERSION >= 18:
                    content, _ = ReportAction._render_qweb_pdf(report_name, [int(record_id)])
                else:
                    content, _ = ReportAction._render_qweb_pdf(report_name, [int(record_id)])
                    
                request.env.cr.execute('ROLLBACK TO SAVEPOINT live_qweb_preview')
                return {
                    'status': 'success',
                    'render_mode': 'pdf',
                    'content_base64': base64.b64encode(content).decode('utf-8')
                }

        except Exception as e:
            # สำคัญ: ถ้าเรนเดอร์พัง ต้อง Rollback เสมอ ไม่งั้น Transaction ของระบบจะล็อก
            request.env.cr.execute('ROLLBACK TO SAVEPOINT live_qweb_preview')
            return {'status': 'error', 'message': str(e), 'traceback': traceback.format_exc()}

    # =================================================================================
    # ROUTE 4: SMART SEARCH - ค้นหา Record สำหรับนำมาเป็นตัวอย่างพรีวิว
    # =================================================================================
    @http.route('/live_qweb/api/get_records', type='json', auth='user')
    def get_live_records(self, report_name, search_term='', **kwargs):
        try:
            if not report_name:
                return {'status': 'error', 'message': 'No report name provided.'}

            # 1. ค้นหาว่า Report นี้ ผูกอยู่กับ Model ไหน (เช่น account.move)
            report = request.env['ir.actions.report'].sudo().search([('report_name', '=', report_name)], limit=1)
            if not report:
                return {'status': 'error', 'message': f'ไม่พบ Report ชื่อ "{report_name}" ในระบบ'}
            model_name = report.model

            # [VERSION UPDATE NOTE]: name_search ถูกลดความสำคัญลงใน Odoo 16+ และอาจหายไปใน 18+ 
            # ถ้าอัปเวอร์ชันแล้วมีปัญหา ให้เปลี่ยนไปใช้คำสั่ง search([('name', 'ilike', search_term)]) แทน
            if search_term:
                if ODOO_VERSION >= 17:
                    # Odoo 17+ แนะนำให้ใช้ search ปกติกับ display_name มากกว่า
                    records = request.env[model_name].sudo().search([('display_name', 'ilike', search_term)], limit=30)
                    record_data = [{'id': r.id, 'name': r.display_name or f"ID: {r.id}"} for r in records]
                else:
                    # Odoo 16- ใช้ name_search ได้เสถียรกว่า
                    records = request.env[model_name].sudo().name_search(name=search_term, operator='ilike', limit=30)
                    record_data = [{'id': r[0], 'name': r[1] or f"ID: {r[0]}"} for r in records]
            else:
                # ถ้าไม่คีย์ค้นหา ให้ดึง 30 รายการล่าสุดมาเลย แบบ Generic สุดๆ
                records = request.env[model_name].sudo().search([], limit=30, order='id desc')
                record_data = [{'id': r.id, 'name': r.display_name or f"ID: {r.id}"} for r in records]
                
            return {
                'status': 'success',
                'model': model_name,
                'records': record_data
            }
        except Exception as e:
            return {'status': 'error', 'message': str(e)}

    # =================================================================================
    # ROUTE 5: DATA INSPECTOR - แกะข้อมูล Record ออกมาดูค่าตัวแปร
    # =================================================================================
    @http.route('/live_qweb/api/inspect', type='json', auth='user')
    def inspect_record(self, report_name, record_id, **kwargs):
        try:
            if not report_name or not record_id:
                return {'status': 'error', 'message': 'Missing report_name or record_id'}

            report = request.env['ir.actions.report'].sudo().search([('report_name', '=', report_name)], limit=1)
            if not report:
                return {'status': 'error', 'message': 'Report not found'}
            
            model_name = report.model
            record = request.env[model_name].sudo().browse(int(record_id))
            
            if not record.exists():
                return {'status': 'error', 'message': 'Record not found in database'}
            
            data = record.read()[0]
            formatted_data = {}
            
            # จัดฟอร์แมตให้อ่านง่ายขึ้น
            for key, value in data.items():
                if isinstance(value, tuple):
                    formatted_data[key] = f"{value[1]} (ID: {value[0]})"
                elif value in [False, None, '']:
                    formatted_data[key] = "False / Empty"
                else:
                    formatted_data[key] = str(value)
                    
            return {
                'status': 'success',
                'model': model_name,
                'data': formatted_data
            }
        except Exception as e:
            return {'status': 'error', 'message': str(e), 'traceback': traceback.format_exc()}