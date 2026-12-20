param(
    [string]$DocumentPath = (Join-Path (Split-Path -Parent $PSScriptRoot) 'Doc\handbook-261019\workforce-housing-learning-handbook.docx'),
    [string]$PdfPath = (Join-Path (Split-Path -Parent $PSScriptRoot) 'tmp\handbook-261019\handbook-review.pdf')
)
$ErrorActionPreference = 'Stop'
$RepoRoot = Split-Path -Parent $PSScriptRoot
$TempDir = Join-Path $RepoRoot 'tmp\handbook-261019'
New-Item -ItemType Directory -Force -Path $TempDir | Out-Null
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $PdfPath) | Out-Null
$TempDocx = Join-Path $TempDir 'render-copy-handbook.docx'
Copy-Item -LiteralPath $DocumentPath -Destination $TempDocx -Force

# Clean only headless zombie WINWORD processes; never touch interactive user windows.
Get-Process WINWORD -ErrorAction SilentlyContinue |
    Where-Object { $_.MainWindowHandle -eq 0 } |
    Stop-Process -Force -ErrorAction SilentlyContinue

$wordApp = $null
$handbookDoc = $null
$initialDocs = 0
try {
    $wordApp = New-Object -ComObject Word.Application
    $wordApp.Visible = $false
    $wordApp.DisplayAlerts = 0
    $wordApp.AutomationSecurity = 3
    $initialDocs = $wordApp.Documents.Count
    $handbookDoc = $wordApp.Documents.Open($TempDocx, $false, $false)
    $null = $handbookDoc.Fields.Update()
    foreach ($contents in $handbookDoc.TablesOfContents) {
        $contents.Update()
        $contents.Range.Font.Name = 'TH Sarabun New'
        $contents.Range.Font.Size = 14
        $contents.Range.ParagraphFormat.SpaceBefore = 0
        $contents.Range.ParagraphFormat.SpaceAfter = 0
        $contents.Range.ParagraphFormat.LineSpacingRule = 0
    }
    $handbookDoc.Content.Font.Name = 'TH Sarabun New'
    $handbookDoc.Content.Font.NameBi = 'TH Sarabun New'
    $handbookDoc.Paragraphs.Item(2).Borders.Enable = 0
    $handbookDoc.Repaginate()
    foreach ($contents in $handbookDoc.TablesOfContents) {
        $contents.UpdatePageNumbers()
    }
    $handbookDoc.Save()
    $handbookDoc.ExportAsFixedFormat($PdfPath, 17)
    $stats = [pscustomobject]@{
        document = $DocumentPath
        review_pdf = $PdfPath
        pages = $handbookDoc.ComputeStatistics(2)
        toc_count = $handbookDoc.TablesOfContents.Count
        table_count = $handbookDoc.Tables.Count
        body_font = $handbookDoc.Content.Font.Name
    }
    $handbookDoc.Close(0)
    [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($handbookDoc)
    $handbookDoc = $null
    Copy-Item -LiteralPath $TempDocx -Destination $DocumentPath -Force
    $stats | ConvertTo-Json -Compress
}
finally {
    if ($null -ne $handbookDoc) {
        $handbookDoc.Close(0)
        [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($handbookDoc)
    }
    if ($null -ne $wordApp) {
        if ($initialDocs -eq 0) {
            $wordApp.Quit(0)
        }
        [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($wordApp)
    }
    Remove-Item -LiteralPath $TempDocx -Force -ErrorAction SilentlyContinue
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
}
