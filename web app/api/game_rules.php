<?php
// Helper Ank calculator
function calculateAnkDigit($panna) {
    if (!$panna || strlen($panna) !== 3 || !ctype_digit($panna)) return null;
    $sum = (int)$panna[0] + (int)$panna[1] + (int)$panna[2];
    return (string)($sum % 10);
}

function checkBidWin($gameType, $session, $digit, $openAnk, $openPanna, $closeAnk, $closePanna, $jodi) {
    $gt = strtolower(trim($gameType));
    $sess = strtoupper(trim($session));
    $d = trim((string)$digit);

    if (strpos($gt, 'single digit') !== false) {
        if ($sess === 'OPEN' && $openAnk !== null) return ($d === (string)$openAnk);
        if ($sess === 'CLOSE' && $closeAnk !== null) return ($d === (string)$closeAnk);
    } elseif (strpos($gt, 'odd even') !== false || strpos($gt, 'odd_even') !== false) {
        $ank = ($sess === 'OPEN') ? $openAnk : $closeAnk;
        if ($ank !== null) {
            $isOdd = ((int)$ank % 2 !== 0);
            $uDigit = strtoupper($d);
            if ($uDigit === 'ODD' && $isOdd) return true;
            if ($uDigit === 'EVEN' && !$isOdd) return true;
            if (ctype_digit($d) && (int)$d === (int)$ank) return true;
        }
    } elseif (strpos($gt, 'jodi') !== false || strpos($gt, 'red bracket') !== false) {
        if ($jodi && strlen($jodi) === 2 && strpos($jodi, '*') === false) {
            return ($d === (string)$jodi);
        }
    } elseif (strpos($gt, 'single panna') !== false || strpos($gt, 'single pana') !== false ||
              strpos($gt, 'double panna') !== false || strpos($gt, 'double pana') !== false ||
              strpos($gt, 'triple panna') !== false || strpos($gt, 'triple pana') !== false ||
              strpos($gt, 'panel group') !== false) {
        if ($sess === 'OPEN' && $openPanna && $openPanna !== '***') return ($d === (string)$openPanna);
        if ($sess === 'CLOSE' && $closePanna && $closePanna !== '***') return ($d === (string)$closePanna);
    } elseif (strpos($gt, 'half sangam') !== false) {
        $normalized = preg_replace('/\s*[×x*]\s*/u', '*', $d);
        if ($openPanna && $closeAnk !== null) {
            if ($normalized === "{$openPanna}*{$closeAnk}") return true;
        }
        if ($openAnk !== null && $closePanna) {
            if ($normalized === "{$openAnk}*{$closePanna}") return true;
        }
    } elseif (strpos($gt, 'full sangam') !== false) {
        if ($openPanna && $closePanna && $openPanna !== '***' && $closePanna !== '***') {
            if (preg_replace('/\s*[×x*]\s*/u', '*', $d) === "{$openPanna}*{$closePanna}") return true;
        }
    }
    return false;
}

