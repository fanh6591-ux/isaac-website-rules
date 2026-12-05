<?php defined('ABSPATH') || exit; ?>
<div class="wrap idi-admin" id="idi-app" data-target="<?php echo esc_attr($data['key']); ?>" data-expected="<?php echo esc_attr(wp_json_encode($data['expected'])); ?>">
<h1>导入文档</h1>
<p>先检查转换预览，再采用到草稿。发布仍在文章编辑器中完成。</p>
<p><a href="<?php echo esc_url(admin_url('admin.php?page=isaac-article-editor')); ?>">返回文章编辑器</a></p>
<form id="idi-upload"><label>选择文档 <input type="file" name="file" accept=".pdf,.docx,.doc,.rtf,.odt,.txt,.md,.markdown,.html,.htm" required></label> <button class="button button-primary">转换并预览</button></form>
<p class="description">PDF、Word（DOCX/DOC）、RTF、ODT：最多20MiB；UTF-8纯文本、Markdown、HTML：最多2MiB。PDF最多100页，图片最多80张、单张5MiB、合计40MiB。复杂Word排版可能改变；扫描PDF保留版面，不自动OCR。</p>
<p id="idi-status" role="status" aria-live="polite"></p>
<section id="idi-candidate" hidden>
<h2>候选预览</h2><p id="idi-name"></p><ul id="idi-warnings"></ul>
<label id="idi-mode-label" hidden>采用方式 <select id="idi-mode"><option value="pdf-layout">保留PDF逐页版面</option><option value="pdf-text">提取文字作为可编辑正文</option></select></label>
<p><a id="idi-original">下载私有原件</a></p>
<div id="idi-preview" class="idi-preview"></div>
<p><button type="button" id="idi-adopt" class="button button-primary">已检查，采用到草稿</button> <a id="idi-edit" hidden>打开草稿继续编辑</a></p>
</section>
</div>
