param(
    [string]$DocumentPath = 'D:\THE LAST PROJECT\Doc\handbook-261019\workforce-housing-learning-handbook.docx',
    [string]$PdfPath = 'D:\THE LAST PROJECT\tmp\handbook-261019\handbook-review.pdf'
)
$ErrorActionPreference = 'Stop'
$wordApp = $null
$handbookDoc = $null
try {
    $wordApp = New-Object -ComObject Word.Application
    $wordApp.Visible = $false
    $wordApp.DisplayAlerts = 0
    $wordApp.AutomationSecurity = 3
    $handbookDoc = $wordApp.Documents.Open($DocumentPath, $false, $false)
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
    [pscustomobject]@{
        document = $DocumentPath
        review_pdf = $PdfPath
        pages = $handbookDoc.ComputeStatistics(2)
        toc_count = $handbookDoc.TablesOfContents.Count
        table_count = $handbookDoc.Tables.Count
        body_font = $handbookDoc.Content.Font.Name
    } | ConvertTo-Json -Compress
}
finally {
    if ($null -ne $handbookDoc) {
        $handbookDoc.Close(0)
        [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($handbookDoc)
    }
    if ($null -ne $wordApp) {
        $wordApp.Quit(0)
        [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($wordApp)
    }
}
