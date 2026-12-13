<?php
/**
 * App configuration loader
 */

require_once __DIR__ . '/data.php';

define('CONFIG_PATH', __DIR__ . '/../data/config.json');

function load_config(): array {
    $defaults = [
        'koma_count'              => 6,
        'koma_duration_minutes'   => 80,
        'max_duration_minutes'    => 100,
        'theme'                   => 'dark',
        'day_goal'               => 6,         // 作業日の既定の目標コマ数（#T-025。1〜24。週の目標はその週の日ごとの目標の合算）
        'time_manage_url'        => 'https://i381.motisan.info/?embed=1', // 時間管理タブで iframe に出す time-manage の URL（ローカルでは time_manage_url() が time-manage.local に替える）
        'week_off_days'          => [4, 5],    // 休みの曜日 0=日〜6=土（#T-011。既定は木・金）
        'hooks' => [
            'koma_start'    => ['url' => '', 'method' => 'GET', 'enabled' => false],
            'koma_complete' => ['url' => '', 'method' => 'GET', 'enabled' => false],
            'koma_80min'    => ['url' => '', 'method' => 'GET', 'enabled' => false],
            'koma_100min'   => ['url' => '', 'method' => 'GET', 'enabled' => false],
            'break_notify'  => ['url' => '', 'method' => 'GET', 'enabled' => false],
        ],
    ];

    $stored = json_read(CONFIG_PATH);
    if ($stored === null) {
        json_write(CONFIG_PATH, $defaults);
        return $defaults;
    }
    // Merge to ensure all keys exist
    $merged = array_replace_recursive($defaults, $stored);
    // 配列は添字ごとに混ざってしまう（[4,5] と [3] が [3,5] になる）ので、保存値で置き換える
    if (isset($stored['week_off_days']) && is_array($stored['week_off_days'])) {
        $merged['week_off_days'] = $stored['week_off_days'];
    }
    return $merged;
}

function save_config(array $config): bool {
    return json_write(CONFIG_PATH, $config);
}

/**
 * 時間管理タブの iframe に出す URL。config.json の time_manage_url で上書きできる。
 * ローカル（koma-web.local）で開いているときは、設定が既定のままなら time-manage.local を指す。
 */
function time_manage_url(array $config): string {
    $url = (string)($config['time_manage_url'] ?? '');
    $stored = json_read(CONFIG_PATH);
    $isDefault = !is_array($stored) || !isset($stored['time_manage_url']);
    if ($isDefault && function_exists('auth_is_local') && auth_is_local()) {
        return 'https://time-manage.local/?embed=1';
    }
    return $url;
}
