import type { ValidationReport, ValidationResult, ValidationIssue } from './ValidationEngine';

/**
 * Export formats for validation reports
 */
export type ExportFormat = 'json' | 'csv' | 'html' | 'markdown';

/**
 * Validation report exporter
 */
export class ValidationExporter {
  /**
   * Export validation report to specified format
   */
  static async exportReport(report: ValidationReport, format: ExportFormat): Promise<string> {
    switch (format) {
      case 'json':
        return this.exportToJSON(report);
      case 'csv':
        return this.exportToCSV(report);
      case 'html':
        return this.exportToHTML(report);
      case 'markdown':
        return this.exportToMarkdown(report);
      default:
        throw new Error(`Unsupported export format: ${format}`);
    }
  }

  /**
   * Download report as file
   */
  static async downloadReport(report: ValidationReport, format: ExportFormat, filename?: string): Promise<void> {
    const exportContent = await this.exportReport(report, format);
    const blob = new Blob([exportContent], { 
      type: this.getMimeType(format) 
    });
    
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename || this.generateFilename(report, format);
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    URL.revokeObjectURL(url);
  }

  private static exportToJSON(report: ValidationReport): string {
    return JSON.stringify(report, null, 2);
  }

  private static exportToCSV(report: ValidationReport): string {
    const headers = [
      'Entity ID',
      'Entity Type',
      'Issue ID',
      'Severity',
      'Category',
      'Title',
      'Description',
      'Arc ID',
      'Storylet ID',
      'Choice ID'
    ];

    const rows: string[] = [headers.join(',')];

    for (const result of report.results) {
      for (const issue of result.issues) {
        const row = [
          this.csvEscape(result.entityId),
          this.csvEscape(result.entityType),
          this.csvEscape(issue.id),
          this.csvEscape(issue.severity),
          this.csvEscape(issue.category),
          this.csvEscape(issue.title),
          this.csvEscape(issue.description),
          this.csvEscape(issue.location.arcId || ''),
          this.csvEscape(issue.location.storyletId || ''),
          this.csvEscape(issue.location.choiceId || '')
        ];
        rows.push(row.join(','));
      }
    }

    return rows.join('\n');
  }

  private static exportToHTML(report: ValidationReport): string {
    const timestamp = new Date(report.timestamp).toLocaleString();
    
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Validation Report - ${report.id}</title>
    <style>
        body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; 
            line-height: 1.6; 
            max-width: 1200px; 
            margin: 0 auto; 
            padding: 20px; 
            background: #f5f5f5;
        }
        .header { 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
            color: white; 
            padding: 30px; 
            border-radius: 10px; 
            margin-bottom: 30px;
        }
        .summary { 
            display: grid; 
            grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); 
            gap: 15px; 
            margin-bottom: 30px;
        }
        .summary-item { 
            background: white; 
            padding: 20px; 
            border-radius: 8px; 
            text-align: center; 
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        .summary-value { 
            font-size: 2em; 
            font-weight: bold; 
            margin-bottom: 5px;
        }
        .entity { 
            background: white; 
            margin-bottom: 20px; 
            border-radius: 8px; 
            overflow: hidden; 
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        .entity-header { 
            background: #f8f9fa; 
            padding: 15px 20px; 
            border-bottom: 1px solid #e9ecef; 
            font-weight: bold;
        }
        .issue { 
            padding: 15px 20px; 
            border-bottom: 1px solid #f1f3f4;
        }
        .issue:last-child { 
            border-bottom: none; 
        }
        .issue-header { 
            display: flex; 
            align-items: center; 
            gap: 10px; 
            margin-bottom: 8px;
        }
        .severity-error { color: #dc3545; }
        .severity-warning { color: #fd7e14; }
        .severity-info { color: #0d6efd; }
        .severity-suggestion { color: #198754; }
        .category { 
            background: #e9ecef; 
            padding: 2px 8px; 
            border-radius: 12px; 
            font-size: 0.8em;
        }
        .suggestions { 
            background: rgba(25, 135, 84, 0.1); 
            padding: 10px; 
            border-radius: 4px; 
            margin-top: 10px;
        }
        .suggestions ul { 
            margin: 5px 0; 
            padding-left: 20px;
        }
        .recommendations {
            background: white;
            padding: 20px;
            border-radius: 8px;
            margin-bottom: 20px;
            border-left: 4px solid #0d6efd;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>📋 Validation Report</h1>
        <p><strong>Report ID:</strong> ${report.id}</p>
        <p><strong>Generated:</strong> ${timestamp}</p>
        <p><strong>Scope:</strong> ${this.formatScope(report.scope)}</p>
    </div>

    <div class="summary">
        <div class="summary-item">
            <div class="summary-value">${report.summary.overallScore}</div>
            <div>Overall Score</div>
        </div>
        <div class="summary-item">
            <div class="summary-value severity-error">${report.summary.errorCount}</div>
            <div>🚨 Errors</div>
        </div>
        <div class="summary-item">
            <div class="summary-value severity-warning">${report.summary.warningCount}</div>
            <div>⚠️ Warnings</div>
        </div>
        <div class="summary-item">
            <div class="summary-value severity-info">${report.summary.infoCount}</div>
            <div>ℹ️ Info</div>
        </div>
        <div class="summary-item">
            <div class="summary-value severity-suggestion">${report.summary.suggestionCount}</div>
            <div>💡 Suggestions</div>
        </div>
    </div>

    ${report.recommendations.length > 0 ? `
    <div class="recommendations">
        <h3>📋 Recommendations</h3>
        <ul>
            ${report.recommendations.map(rec => `<li>${this.htmlEscape(rec)}</li>`).join('')}
        </ul>
    </div>
    ` : ''}

    ${report.results.map(result => this.formatResultHTML(result)).join('')}
</body>
</html>`;
  }

  private static exportToMarkdown(report: ValidationReport): string {
    const timestamp = new Date(report.timestamp).toLocaleString();
    
    let markdown = `# 📋 Validation Report

**Report ID:** ${report.id}  
**Generated:** ${timestamp}  
**Scope:** ${this.formatScope(report.scope)}

## 📊 Summary

| Metric | Count |
|--------|-------|
| Overall Score | ${report.summary.overallScore}/100 |
| 🚨 Errors | ${report.summary.errorCount} |
| ⚠️ Warnings | ${report.summary.warningCount} |
| ℹ️ Info | ${report.summary.infoCount} |
| 💡 Suggestions | ${report.summary.suggestionCount} |

`;

    if (report.recommendations.length > 0) {
      markdown += `## 📋 Recommendations

${report.recommendations.map(rec => `- ${rec}`).join('\n')}

`;
    }

    markdown += `## 🔍 Detailed Results

`;

    for (const result of report.results) {
      if (result.issues.length === 0) continue;

      markdown += `### ${this.getEntityIcon(result.entityType)} ${result.entityId}

**Type:** ${result.entityType}  
**Score:** ${result.score}/100  
**Issues:** ${result.issues.length}

`;

      for (const issue of result.issues) {
        const severityIcon = this.getSeverityIcon(issue.severity);
        markdown += `#### ${severityIcon} ${issue.title}

**Severity:** ${issue.severity}  
**Category:** ${issue.category}  
**Location:** ${this.formatLocation(issue.location)}

${issue.description}

`;

        if (issue.suggestions && issue.suggestions.length > 0) {
          markdown += `**💡 Suggestions:**
${issue.suggestions.map(s => `- ${s}`).join('\n')}

`;
        }
      }
    }

    return markdown;
  }

  private static formatResultHTML(result: ValidationResult): string {
    if (result.issues.length === 0) return '';

    const entityIcon = this.getEntityIcon(result.entityType);
    
    return `
    <div class="entity">
        <div class="entity-header">
            ${entityIcon} ${this.htmlEscape(result.entityId)} (${result.entityType})
            <span style="float: right;">Score: ${result.score}/100 | Issues: ${result.issues.length}</span>
        </div>
        ${result.issues.map(issue => this.formatIssueHTML(issue)).join('')}
    </div>`;
  }

  private static formatIssueHTML(issue: ValidationIssue): string {
    const severityIcon = this.getSeverityIcon(issue.severity);
    const suggestions = issue.suggestions && issue.suggestions.length > 0 
      ? `<div class="suggestions">
           <strong>💡 Suggestions:</strong>
           <ul>${issue.suggestions.map(s => `<li>${this.htmlEscape(s)}</li>`).join('')}</ul>
         </div>`
      : '';

    return `
    <div class="issue">
        <div class="issue-header">
            <span class="severity-${issue.severity}">${severityIcon}</span>
            <strong>${this.htmlEscape(issue.title)}</strong>
            <span class="category">${issue.category}</span>
        </div>
        <p>${this.htmlEscape(issue.description)}</p>
        <small><strong>Location:</strong> ${this.formatLocation(issue.location)}</small>
        ${suggestions}
    </div>`;
  }

  private static formatScope(scope: ValidationReport['scope']): string {
    const parts: string[] = [];
    
    if (scope.arcIds && scope.arcIds.length > 0) {
      parts.push(`${scope.arcIds.length} arc${scope.arcIds.length !== 1 ? 's' : ''}`);
    }
    
    if (scope.storyletIds && scope.storyletIds.length > 0) {
      parts.push(`${scope.storyletIds.length} storylet${scope.storyletIds.length !== 1 ? 's' : ''}`);
    }
    
    if (scope.includeUnlinked) {
      parts.push('including unlinked content');
    }
    
    return parts.length > 0 ? parts.join(', ') : 'entire project';
  }

  private static formatLocation(location: ValidationIssue['location']): string {
    const parts: string[] = [];
    
    if (location.arcId) parts.push(`Arc: ${location.arcId}`);
    if (location.storyletId) parts.push(`Storylet: ${location.storyletId}`);
    if (location.choiceId) parts.push(`Choice: ${location.choiceId}`);
    if (location.clueId) parts.push(`Clue: ${location.clueId}`);
    
    return parts.length > 0 ? parts.join(' | ') : 'Global';
  }

  private static getEntityIcon(entityType: string): string {
    switch (entityType) {
      case 'arc': return '📚';
      case 'storylet': return '📄';
      case 'choice': return '🔗';
      case 'clue': return '🔍';
      case 'minigame': return '🎮';
      default: return '❓';
    }
  }

  private static getSeverityIcon(severity: string): string {
    switch (severity) {
      case 'error': return '🚨';
      case 'warning': return '⚠️';
      case 'info': return 'ℹ️';
      case 'suggestion': return '💡';
      default: return '❓';
    }
  }

  private static getMimeType(format: ExportFormat): string {
    switch (format) {
      case 'json': return 'application/json';
      case 'csv': return 'text/csv';
      case 'html': return 'text/html';
      case 'markdown': return 'text/markdown';
      default: return 'text/plain';
    }
  }

  private static generateFilename(report: ValidationReport, format: ExportFormat): string {
    const timestamp = new Date(report.timestamp).toISOString().slice(0, 19).replace(/:/g, '-');
    return `validation-report-${timestamp}.${format}`;
  }

  private static csvEscape(value: string): string {
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }

  private static htmlEscape(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}