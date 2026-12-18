<?php
// Elderflora Nursery: shows the live Glasshouse build at calebslain.com/elderfloranursery/ without copying it.
// Every request in this folder is fetched from the one source below and passed through. The page itself is checked
// against the source on every visit, so a new build shows at once. Only GET and HEAD, no cookies, no other hosts.
const SOURCE = 'https://the-glasshouse-slain.pipedpause17.chatgpt.site';
const TITLE  = 'Elderflora Nursery';
const BLURB  = 'Walk through the glasshouse.';
const MARK   = '-efn1';   // added to the page's version tag; change it when the share tags below change

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method !== 'GET' && $method !== 'HEAD') { http_response_code(405); header('Allow: GET, HEAD'); exit; }

// the part of the address after this folder
$base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/') . '/';
$uri  = $_SERVER['REQUEST_URI'] ?? $base;
$q    = strpos($uri, '?');
$path = $q === false ? $uri : substr($uri, 0, $q);
$qs   = $q === false ? '' : substr($uri, $q);
if ($path . '/' === $base) { header('Location: ' . $base . $qs, true, 301); exit; }
if (strncmp($path, $base, strlen($base)) !== 0) { http_response_code(404); exit; }
$rel = substr($path, strlen($base));
if ($rel === 'proxy.php') $rel = '';
if (strpos(rawurldecode($rel), '..') !== false || preg_match('#[^A-Za-z0-9_\-./%~+,@=]#', $rel)) { http_response_code(400); exit; }

$send = ['Accept: ' . ($_SERVER['HTTP_ACCEPT'] ?? '*/*')];
if (!empty($_SERVER['HTTP_IF_NONE_MATCH']))     $send[] = 'If-None-Match: ' . str_replace(MARK, '', $_SERVER['HTTP_IF_NONE_MATCH']);
if (!empty($_SERVER['HTTP_IF_MODIFIED_SINCE'])) $send[] = 'If-Modified-Since: ' . $_SERVER['HTTP_IF_MODIFIED_SINCE'];
if (!empty($_SERVER['HTTP_RANGE']))             $send[] = 'Range: ' . $_SERVER['HTTP_RANGE'];

$head = []; $status = 0; $isHtml = false; $started = false; $body = '';
$ch = curl_init(SOURCE . '/' . $rel . $qs);
curl_setopt_array($ch, [
  CURLOPT_HTTPHEADER => $send, CURLOPT_ENCODING => '', CURLOPT_FOLLOWLOCATION => false, CURLOPT_NOBODY => $method === 'HEAD',
  CURLOPT_CONNECTTIMEOUT => 10, CURLOPT_TIMEOUT => 120, CURLOPT_USERAGENT => 'calebslain.com nursery proxy',
  CURLOPT_HEADERFUNCTION => function ($c, $line) use (&$head, &$status) {
    if (preg_match('#^HTTP/\S+\s+(\d+)#', $line, $m)) { $status = (int)$m[1]; $head = []; }
    elseif (($p = strpos($line, ':')) !== false) $head[strtolower(trim(substr($line, 0, $p)))] = trim(substr($line, $p + 1));
    return strlen($line);
  },
  CURLOPT_WRITEFUNCTION => function ($c, $chunk) use (&$head, &$status, &$isHtml, &$started, &$body) {
    if (!$started) { $started = true; $isHtml = stripos($head['content-type'] ?? '', 'text/html') === 0 && $status === 200; if (!$isHtml) start($status, $head, false); }
    if ($isHtml) $body .= $chunk; else { echo $chunk; flush(); }
    return strlen($chunk);
  },
]);
$ok = curl_exec($ch);
curl_close($ch);
if ($ok === false && !$started && !$status) { http_response_code(502); header('Content-Type: text/plain; charset=utf-8'); header('Cache-Control: no-store'); echo 'The nursery is not answering right now. Please try again in a moment.'; exit; }
if (!$started) { start($status, $head, stripos($head['content-type'] ?? '', 'text/html') === 0); exit; }   // no body: 304, HEAD, redirect
if (!$isHtml) exit;

// the page: add the share tags, then send it (compressed when the browser accepts that)
// the source's host adds a small checking script with a new code on every request; it cannot work from this address, and it would make every copy look new
$body = preg_replace('#<script>\(function\(\)\{function c\(\)\{var b=a\.contentDocument.*?</script>#s', '', $body);
$here = 'https://' . ($_SERVER['HTTP_HOST'] ?? 'www.calebslain.com') . $base;
$t = htmlspecialchars(TITLE, ENT_QUOTES); $d = htmlspecialchars(BLURB, ENT_QUOTES);
$tags = "\n<meta property=\"og:type\" content=\"website\">\n<meta property=\"og:site_name\" content=\"Caleb Slain\">\n<meta property=\"og:title\" content=\"$t\">\n<meta property=\"og:description\" content=\"$d\">\n"
      . "<meta property=\"og:url\" content=\"$here\">\n<meta property=\"og:image\" content=\"{$here}share.jpg\">\n<meta property=\"og:image:width\" content=\"1200\">\n<meta property=\"og:image:height\" content=\"630\">\n"
      . "<meta name=\"twitter:card\" content=\"summary_large_image\">\n<meta name=\"twitter:title\" content=\"$t\">\n<meta name=\"twitter:description\" content=\"$d\">\n<meta name=\"twitter:image\" content=\"{$here}share.jpg\">\n<link rel=\"canonical\" href=\"$here\">\n";
$body = preg_replace('#<head[^>]*>#i', '$0' . str_replace('$', '\$', $tags), $body, 1, $n);
if (!$n) $body = $tags . $body;
$head['etag'] = '"' . md5($body) . '"';                       // the page's own version tag: an unchanged build costs the visitor no download
if (trim($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === preg_replace('/"$/', MARK . '"', $head['etag'])) { start(304, $head, true); exit; }
start(200, $head, true);
if (strpos($_SERVER['HTTP_ACCEPT_ENCODING'] ?? '', 'gzip') !== false && function_exists('gzencode') && !ini_get('zlib.output_compression')) { $body = gzencode($body, 6); header('Content-Encoding: gzip'); }
header('Vary: Accept-Encoding');
header('Content-Length: ' . strlen($body));
echo $body;

function start(int $status, array $head, bool $html): void {
  http_response_code($status ?: 502);
  foreach (['content-type', 'last-modified', 'content-range', 'accept-ranges', 'location'] as $k) if (isset($head[$k])) header($k . ': ' . $head[$k]);
  if (isset($head['etag'])) header('ETag: ' . ($html ? preg_replace('/"$/', MARK . '"', $head['etag']) : $head['etag']));
  // the page is checked with the source on every visit; pictures keep what the source says, or one hour
  header('Cache-Control: ' . ($html ? 'no-cache' : ($head['cache-control'] ?? 'public, max-age=3600')));
  if (!$html && isset($head['content-length']) && !isset($head['content-encoding'])) header('Content-Length: ' . $head['content-length']);
  header('X-Content-Type-Options: nosniff');
}
