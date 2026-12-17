$body = @{
  contactName = "Trianah"
  imageUrl = "https://picsum.photos/800/600"
  caption = "Tes foto dari WA"
  fileName = "tes-wa.jpg"
} | ConvertTo-Json

try {
  $res = Invoke-RestMethod -Uri "https://pixorami.vercel.app/api/whatsapp-bridge" `
    -Method Post `
    -Headers @{
      "Content-Type" = "application/json"
      "x-wa-bridge-secret" = "pixorami"
    } `
    -Body $body
  $res | ConvertTo-Json -Depth 5
} catch {
  if ($_.Exception.Response) {
    $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
    $reader.BaseStream.Position = 0
    $reader.ReadToEnd()
  } else {
    $_.Exception.Message
  }
}
