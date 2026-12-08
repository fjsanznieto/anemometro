# ============================================================================
# SIMULADOR DE ESTACIÓN METEOROLÓGICA WH2650
# ============================================================================
# Simula el envío de datos de la estación a Cloudflare Worker
# Útil para desarrollo y testing sin hardware físico
# ============================================================================

param(
    [string]$Url = "https://punta-umbria-windts.javisanz-984.workers.dev/",
    [string]$PassKey = $env:STATION_PASSKEY,
    [string]$Token = $env:INGEST_TOKEN,
    [int]$IntervalSeconds = 5,
    [switch]$Realistic = $true,
    [switch]$Storm = $false,
    [switch]$Calm = $false
)

# Números siempre con punto decimal, como la estación real (Windows en español usaría coma).
[System.Threading.Thread]::CurrentThread.CurrentCulture = [System.Globalization.CultureInfo]::InvariantCulture

# Dirección secreta: si hay token, se envía a <Url>/in/<token>
if (-not [string]::IsNullOrWhiteSpace($Token)) { $Url = $Url.TrimEnd("/") + "/in/" + $Token }

if ([string]::IsNullOrWhiteSpace($PassKey)) {
    Write-Host "Falta la PASSKEY: usa -PassKey <clave> o define `$env:STATION_PASSKEY" -ForegroundColor Red
    exit 1
}

# Colores para output
$ColorInfo = "Cyan"
$ColorSuccess = "Green"
$ColorWarning = "Yellow"
$ColorError = "Red"

# Banner
Clear-Host
Write-Host "╔══════════════════════════════════════════════════════════╗" -ForegroundColor $ColorInfo
Write-Host "║  🌊 SIMULADOR ESTACIÓN METEOROLÓGICA WH2650             ║" -ForegroundColor $ColorInfo
Write-Host "║  Punta Umbría - KiteSpot Live                           ║" -ForegroundColor $ColorInfo
Write-Host "╚══════════════════════════════════════════════════════════╝" -ForegroundColor $ColorInfo
Write-Host ""
Write-Host "📡 Endpoint: $Url" -ForegroundColor Gray
Write-Host "🔑 PassKey:  ****$($PassKey.Substring([Math]::Max(0, $PassKey.Length - 4)))" -ForegroundColor Gray
Write-Host "⏱️  Intervalo: $IntervalSeconds segundos" -ForegroundColor Gray

if ($Storm) {
    Write-Host "🌪️  MODO: Tormenta (vientos extremos)" -ForegroundColor $ColorWarning
} elseif ($Calm) {
    Write-Host "😴 MODO: Calma (vientos bajos)" -ForegroundColor $ColorInfo
} else {
    Write-Host "🎯 MODO: Realista (condiciones variables)" -ForegroundColor $ColorSuccess
}

Write-Host ""
Write-Host "Presiona Ctrl+C para detener el simulador." -ForegroundColor Gray
Write-Host "═══════════════════════════════════════════════════════════" -ForegroundColor Gray
Write-Host ""

# Valores base según modo
if ($Storm) {
    $baseSpeed = 35.0
    $baseDir = 270
    $maxDailyGust = 50.0
    $tempBase = 60.0
    $humidityBase = 80
} elseif ($Calm) {
    $baseSpeed = 5.0
    $baseDir = 180
    $maxDailyGust = 8.0
    $tempBase = 75.0
    $humidityBase = 50
} else {
    $baseSpeed = 15.0
    $baseDir = 220
    $maxDailyGust = 25.0
    $tempBase = 70.0
    $humidityBase = 65
}

# Estadísticas
$totalSent = 0
$totalErrors = 0
$startTime = Get-Date

# Función para generar variación natural
function Get-NaturalVariation {
    param(
        [double]$Base,
        [double]$MinVar,
        [double]$MaxVar,
        [double]$Trend = 0
    )
    
    $variation = Get-Random -Minimum $MinVar -Maximum $MaxVar
    $trendEffect = $Trend * (Get-Random -Minimum -0.5 -Maximum 0.5)
    return $Base + $variation + $trendEffect
}

# Función para simular condiciones cambiantes
function Get-WeatherTrend {
    param([int]$Iteration)
    
    # Tendencia sinusoidal para simular cambios naturales
    $cycle = [Math]::Sin($Iteration * 0.1)
    return $cycle * 2
}

# Loop principal
$iteration = 0
while($true) {
    $iteration++
    
    # Calcular tendencia del tiempo
    $trend = Get-WeatherTrend -Iteration $iteration
    
    # Generar datos con variaciones naturales
    $windSpeed = Get-NaturalVariation -Base $baseSpeed -MinVar -3.0 -MaxVar 3.0 -Trend $trend
    $windSpeed = [Math]::Max(0, $windSpeed)  # No negativo
    
    # Las rachas son siempre mayores que el viento constante
    $windGust = $windSpeed + (Get-Random -Minimum 2.0 -Maximum 8.0)
    
    # Dirección con pequeñas variaciones
    $windDir = ($baseDir + (Get-Random -Minimum -15 -Maximum 15)) % 360
    if ($windDir -lt 0) { $windDir += 360 }
    
    # Actualizar racha máxima del día si es necesario
    if ($windGust -gt $maxDailyGust) { 
        $maxDailyGust = $windGust 
        Write-Host "🏆 Nueva racha máxima del día: $($maxDailyGust.ToString('F2')) MPH" -ForegroundColor $ColorWarning
    }

    # Temperatura con variación lenta
    $temp = Get-NaturalVariation -Base $tempBase -MinVar -2.0 -MaxVar 2.0 -Trend ($trend * 0.5)
    
    # Humedad inversamente proporcional a temperatura (simplificado)
    $humidity = [Math]::Round($humidityBase - ($temp - $tempBase) * 0.5)
    $humidity = [Math]::Max(30, [Math]::Min(95, $humidity))
    
    # Presión con variación muy lenta
    $baro = 29.92 + (Get-Random -Minimum -0.05 -Maximum 0.05)
    
    # UV basado en "hora del día" simulada
    $simulatedHour = ($iteration % 24)
    if ($simulatedHour -ge 10 -and $simulatedHour -le 16) {
        $uv = Get-Random -Minimum 5 -Maximum 9
    } elseif ($simulatedHour -ge 8 -and $simulatedHour -le 18) {
        $uv = Get-Random -Minimum 3 -Maximum 6
    } else {
        $uv = Get-Random -Minimum 0 -Maximum 2
    }
    
    # Radiación solar correlacionada con UV
    $solarRadiation = $uv * 150 + (Get-Random -Minimum -50 -Maximum 50)
    
    # Formatear fecha UTC
    $dateUtc = [DateTime]::UtcNow.ToString("yyyy-MM-dd HH:mm:ss")

    # Crear el cuerpo del POST
    $body = @{
        PASSKEY = $PassKey
        stationtype = "WH2650_SIMULATOR"
        dateutc = $dateUtc
        tempf = $temp.ToString("F1")
        humidity = [int]$humidity
        baromrelin = $baro.ToString("F2")
        winddir = [int][Math]::Round($windDir)
        windspeedmph = $windSpeed.ToString("F2")
        windgustmph = $windGust.ToString("F2")
        maxdailygust = $maxDailyGust.ToString("F2")
        uv = $uv
        solarradiation = $solarRadiation.ToString("F2")
        rainratein = "0.000"
        dailyrainin = "0.000"
        hourlyrainin = "0.000"
    }

    try {
        # Enviar el POST
        $response = Invoke-WebRequest -Uri $Url -Method Post -Body $body -ContentType "application/x-www-form-urlencoded" -TimeoutSec 10
        
        $timestamp = Get-Date -Format "HH:mm:ss"
        $totalSent++
        
        # Determinar color basado en velocidad del viento
        $statusColor = $ColorSuccess
        if ($windSpeed -lt 8) {
            $statusColor = "Gray"
            $condition = "CALMA"
        } elseif ($windSpeed -lt 13) {
            $statusColor = $ColorInfo
            $condition = "LIGERO"
        } elseif ($windSpeed -lt 19) {
            $statusColor = $ColorSuccess
            $condition = "IDEAL"
        } elseif ($windSpeed -lt 25) {
            $statusColor = $ColorWarning
            $condition = "FUERTE"
        } else {
            $statusColor = $ColorError
            $condition = "EXTREMO"
        }
        
        # Conversión a nudos para display
        $knotsSpeed = ($windSpeed * 0.868976).ToString("F1")
        $knotsGust = ($windGust * 0.868976).ToString("F1")
        
        Write-Host "[$timestamp] " -NoNewline -ForegroundColor Gray
        Write-Host "✓ " -NoNewline -ForegroundColor $ColorSuccess
        Write-Host "$knotsSpeed" -NoNewline -ForegroundColor $statusColor
        Write-Host " kt ($condition) | Dir: " -NoNewline
        Write-Host "$([int][Math]::Round($windDir))°" -NoNewline -ForegroundColor Cyan
        Write-Host " | Racha: " -NoNewline
        Write-Host "$knotsGust kt" -NoNewline -ForegroundColor Yellow
        Write-Host " | Temp: " -NoNewline
        Write-Host "$($temp.ToString('F1'))°F" -NoNewline -ForegroundColor Magenta
        Write-Host " | #$totalSent" -ForegroundColor Gray
        
    } catch {
        $totalErrors++
        $timestamp = Get-Date -Format "HH:mm:ss"
        Write-Host "[$timestamp] " -NoNewline -ForegroundColor Gray
        Write-Host "✗ Error: " -NoNewline -ForegroundColor $ColorError
        Write-Host $_.Exception.Message -ForegroundColor $ColorError
        
        # Si hay muchos errores consecutivos, avisar
        if ($totalErrors % 5 -eq 0) {
            Write-Host "⚠️  $totalErrors errores acumulados - Verificar conectividad" -ForegroundColor $ColorWarning
        }
    }

    # Mostrar estadísticas cada 20 iteraciones
    if ($iteration % 20 -eq 0) {
        $elapsed = (Get-Date) - $startTime
        $avgRate = $totalSent / $elapsed.TotalSeconds
        Write-Host "───────────────────────────────────────────────────────────" -ForegroundColor DarkGray
        Write-Host "📊 Estadísticas: " -NoNewline -ForegroundColor $ColorInfo
        Write-Host "$totalSent enviados | " -NoNewline
        Write-Host "$totalErrors errores | " -NoNewline
        Write-Host "Tasa: $($avgRate.ToString('F2'))/s | " -NoNewline
        Write-Host "Tiempo: $($elapsed.ToString('hh\:mm\:ss'))" -ForegroundColor Gray
        Write-Host "───────────────────────────────────────────────────────────" -ForegroundColor DarkGray
    }

    # Esperar antes del siguiente envío
    Start-Sleep -Seconds $IntervalSeconds
}