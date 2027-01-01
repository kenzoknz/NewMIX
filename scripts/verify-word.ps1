param(
  [Parameter(Mandatory = $true)]
  [string]$DocxPath,
  [string]$PdfOut = ""
)

$ErrorActionPreference = "Stop"
$fullDocxPath = (Resolve-Path $DocxPath).Path

$word = $null
$doc = $null
try {
  $word = New-Object -ComObject Word.Application
  $word.Visible = $false
  $word.DisplayAlerts = 0 # wdAlertsNone

  # Open(FileName, ConfirmConversions, ReadOnly, AddToRecentFiles, PasswordDocument,
  #      PasswordTemplate, Revert, WritePasswordDocument, WritePasswordTemplate,
  #      Format, Encoding, Visible, OpenAndRepair, DocumentDirection, NoEncodingDialog)
  $doc = $word.Documents.Open(
    $fullDocxPath,
    $false, # ConfirmConversions
    $true,  # ReadOnly
    $false, # AddToRecentFiles
    "",
    "",
    $false,
    "",
    "",
    0,
    0,
    $false,
    $false, # OpenAndRepair = false (must not silently repair!)
    0,
    $true   # NoEncodingDialog
  )

  $inlineShapes = $doc.InlineShapes.Count
  $shapeInlineCount = 0
  $shapeCount = $doc.Shapes.Count
  for ($i = 1; $i -le $shapeCount; $i++) {
    $sh = $doc.Shapes.Item($i)
    try {
      if ($sh.TextFrame.HasText -ne 0) {
        $shapeInlineCount += $sh.TextFrame.TextRange.InlineShapes.Count
      }
    } catch {
      # Some shapes do not have a TextFrame
    }
  }

  $pages = $doc.ComputeStatistics(2) # wdStatisticPages

  if ($PdfOut -ne "") {
    $fullPdfOut = [System.IO.Path]::GetFullPath($PdfOut)
    $pdfDir = [System.IO.Path]::GetDirectoryName($fullPdfOut)
    if ($pdfDir -and -not (Test-Path $pdfDir)) {
      New-Item -ItemType Directory -Path $pdfDir -Force | Out-Null
    }
    $doc.ExportAsFixedFormat($fullPdfOut, 17) # wdExportFormatPDF
  }

  $result = [PSCustomObject]@{
    path = $fullDocxPath
    opened = $true
    pages = $pages
    inlineShapes = $inlineShapes
    shapes = $shapeCount
    shapeInlineShapes = $shapeInlineCount
    pdfOut = $PdfOut
  }
  $result | ConvertTo-Json -Compress
} finally {
  if ($doc -ne $null) {
    $saveChanges = [ref]0 # wdDoNotSaveChanges
    $doc.Close($saveChanges) | Out-Null
    [System.Runtime.InteropServices.Marshal]::ReleaseComObject($doc) | Out-Null
  }
  if ($word -ne $null) {
    $saveChanges = [ref]0
    $word.Quit($saveChanges) | Out-Null
    [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null
  }
  [GC]::Collect()
  [GC]::WaitForPendingFinalizers()
}
