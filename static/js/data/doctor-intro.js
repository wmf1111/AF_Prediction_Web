/**
 * 医生系统介绍内容数据
 * =========================
 * 编辑此文件来更新系统介绍模块的文字和图片。
 * content 字段支持 HTML。
 */

export const doctorIntroData = {
  usage: {
    title: "使用介绍",
    content: `
      <p style="margin-bottom:24px;color:#606266;">系统采取流程式操作，仅需简单三步即可获取预测结果：</p>
      <div class="steps-container">
        <div class="step-card">
          <div class="step-marker">
            <div class="step-number">1</div>
            <div class="step-line"></div>
          </div>
          <div class="step-body">
            <h5 class="step-title">数据准备</h5>
            <p class="step-desc">请确保已导出患者术中的三维消融点位数据（Excel/CSV格式），并整理好患者最近一次的实验室检验报告。</p>
          </div>
        </div>
        <div class="step-card">
          <div class="step-marker">
            <div class="step-number">2</div>
            <div class="step-line"></div>
          </div>
          <div class="step-body">
            <h5 class="step-title">信息录入</h5>
            <ol class="step-list">
              <li>在「文件上传区」拖入或选择消融点位文件；</li>
              <li>在「临床特征区」填入患者对应的生化指标及既往病史信息；</li>
              <li>为本次预测设置编号和说明。</li>
            </ol>
          </div>
        </div>
        <div class="step-card">
          <div class="step-marker">
            <div class="step-number">3</div>
          </div>
          <div class="step-body">
            <h5 class="step-title">启动预测</h5>
            <p class="step-desc">点击「开始预测」按钮。系统将自动完成数据标准化转换，并通过云端深度学习模型进行实时推断。</p>
          </div>
        </div>
      </div>
    `
  },
  data_format: {
    title: "输入数据格式要求",
    content: `
      <div class="data-notice">
        <span class="notice-icon">&#9888;</span>
        <span>为了保证预测的准确性，请严格遵循以下数据标准：</span>
      </div>

      <h5 class="sub-section">一、消融点特征指标</h5>
      <div class="params-grid">
        <div class="param-card"><span class="param-label">文件格式</span><span class="param-val">.xlsx 或 .csv</span></div>
        <div class="param-card"><span class="param-label">特征维度</span><span class="param-val">模型强制提取文件最后 24 列作为有效特征</span></div>
        <div class="param-card"><span class="param-label">点数限制</span><span class="param-val">系统支持最大 404 个点位的序列输入，点数不足时将自动进行零填充</span></div>
      </div>

      <div class="table-wrapper">
        <table class="feat-table">
          <thead><tr><th>房颤特征</th><th>说明</th></tr></thead>
          <tbody>
            <tr><td><code>X</code></td><td>三维映射系统中的空间坐标（X轴）</td></tr>
            <tr><td><code>Y</code></td><td>三维映射系统中的空间坐标（Y轴）</td></tr>
            <tr><td><code>Z</code></td><td>三维映射系统中的空间坐标（Z轴）</td></tr>
            <tr><td><code>DurationTime</code></td><td>该点的消融持续时间</td></tr>
            <tr><td><code>AverageForce</code></td><td>消融过程中施加的平均接触力</td></tr>
            <tr><td><code>MaxTemperature</code></td><td>消融过程中记录到的最高组织温度</td></tr>
            <tr><td><code>MaxPower</code></td><td>消融过程中提供的最大射频功率</td></tr>
            <tr><td><code>BaseImpedance</code></td><td>消融开始时的基线阻抗值</td></tr>
            <tr><td><code>ImpedanceDrop</code></td><td>消融过程中阻抗降低的程度，反映了病灶形成情况</td></tr>
            <tr><td><code>FTI</code></td><td>接触力与消融时间的综合指标</td></tr>
            <tr><td><code>RFIndex</code></td><td>用于评估消融质量的综合指数</td></tr>
            <tr><td><code>TagIndexStatus</code></td><td>状态标志用于指示标签标注条件</td></tr>
            <tr><td><code>FirstPosTimeStamp</code></td><td>首次检测到该点位置的时间戳</td></tr>
            <tr><td><code>FirstPosPassedFilterTimeStamp</code></td><td>该点首次通过过滤标准的时间戳.</td></tr>
            <tr><td><code>LastPosTimeStamp</code></td><td>最后记录该点位置的时间戳</td></tr>
            <tr><td><code>PresetId</code></td><td>消融过程中所使用的参数预设方案标识符</td></tr>
            <tr><td><code>low_fot_5</code></td><td>若C3FOT值低于5克且低于40%阈值（接触不足），则标记为1</td></tr>
            <tr><td><code>low_fot_4</code></td><td>若C3FOT值低于4克且低于30%阈值（接触不足），则标记为1</td></tr>
            <tr><td><code>high_fot</code></td><td>若C3FOT值过高（过度用力），则标记为1</td></tr>
            <tr><td><code>slide</code></td><td>拖拽点；属于同一拖拽组的消融点共享相同的标签</td></tr>
            <tr><td><code>circle_gap</code></td><td>若初始圆圈中标签之间的间隙超过6毫米，则需标注</td></tr>
            <tr><td><code>circle_breakpoint</code></td><td>若消融圈存在碎片化/不连续点，则标记为1</td></tr>
            <tr><td><code>initial_circle_gap</code></td><td>若初始圆圈中标签之间的间隙超过6毫米，则需标注</td></tr>
            <tr><td><code>initial_circle_breakpoint</code></td><td>若初始圆存在碎片化/不连续点，则标记为1</td></tr>
          </tbody>
        </table>
      </div>

      <h5 class="sub-section">二、临床特征指标</h5>
      <div class="clinical-grid">
        <span class="clinical-chip">天冬氨酸转氨酶 (AST)</span>
        <span class="clinical-chip">线粒体AST (mAST)</span>
        <span class="clinical-chip">血尿素氮 (BUN)</span>
        <span class="clinical-chip">血清磷 (P)</span>
        <span class="clinical-chip">房颤类型</span>
        <span class="clinical-chip">饮酒史</span>
        <span class="clinical-chip">钙通道阻滞剂 (CCB)</span>
        <span class="clinical-chip">肝素使用</span>
      </div>
    `
  },
  model_intro: {
    title: "模型介绍",
    content: `
      <p class="model-summary">本系统的核心是一个经过验证的<strong>双通道融合深度学习网络</strong>。模型框架有效解析了术中消融序列与基线临床特征之间的复杂关系，并采用双分支架构设计用于整合多源数据。</p>

      <div class="model-arch">
        <div class="arch-diagram">
          <div class="arch-box arch-box-blue">
            <div class="arch-icon">&#9889;</div>
            <div class="arch-label">Transformer 编码器</div>
            <div class="arch-desc">多头自注意力机制<br/>捕捉消融点位全局拓扑关系</div>
          </div>
          <div class="arch-arrow">&#8594;</div>
          <div class="arch-box arch-box-teal">
            <div class="arch-icon">&#9410;</div>
            <div class="arch-label">1D-CNN 分支</div>
            <div class="arch-desc">提取术前临床表型<br/>深层非线性关联</div>
          </div>
          <div class="arch-arrow">&#8594;</div>
          <div class="arch-box arch-box-purple">
            <div class="arch-icon">&#9851;</div>
            <div class="arch-label">跨模态融合</div>
            <div class="arch-desc">自适应重权化融合<br/>双通道嵌入向量</div>
          </div>
          <div class="arch-arrow">&#8594;</div>
          <div class="arch-box arch-box-gold">
            <div class="arch-icon">&#9673;</div>
            <div class="arch-label">预测输出</div>
            <div class="arch-desc">术后复发风险概率</div>
          </div>
        </div>
      </div>

      <h5 class="sub-section" style="margin-top:32px;">核心架构</h5>
      <p class="model-text">预测核心基于 <strong>Transformer</strong> 与 <strong>1D-CNN</strong> 构建的双通道融合深度学习网络。系统利用 Transformer 编码器分支的多头自注意力机制（Self-Attention）捕捉消融点位间的全局拓扑关系，并结合一维卷积神经网络（1D-CNN）提取术前静态临床表型间的深层非线性关联。这两路特定模态的嵌入向量最终通过跨模态注意力模块进行自适应重权化融合，从而能够捕捉术中实时数据与术前指标间复杂的相互依赖关系。</p>

      <div class="model-metric">
        <div class="metric-card">
          <div class="metric-value">0.842 <span class="metric-plusmn">&plusmn; 0.017</span></div>
          <div class="metric-label">AUC（受试者工作特征曲线下面积）</div>
          <div class="metric-ci">95% CI: 0.830 – 0.854</div>
        </div>
        <div class="metric-note">模型基于真实世界数据验证，较传统机器学习基线方法实现了显著性能提升。</div>
      </div>
    `
  }
};
