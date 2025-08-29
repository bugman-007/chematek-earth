<?php
function enqueue_globe_assets() {
    if (is_page('new-homepage')) {
        wp_enqueue_script('three-js', 'https://cdn.jsdelivr.net/npm/three@0.152.2/build/three.min.js', [], null, true);
        wp_enqueue_script('gsap', 'https://cdn.jsdelivr.net/npm/gsap@3.12.2/dist/gsap.min.js', [], null, true);
        wp_enqueue_script('gsap-scrolltrigger', 'https://cdn.jsdelivr.net/npm/gsap@3.12.2/dist/ScrollTrigger.min.js', ['gsap'], null, true);
        wp_enqueue_script('globe-script', get_template_directory_uri() . '/js/globe-wireframe.js', ['three-js', 'gsap', 'gsap-scrolltrigger'], null, true);

        wp_localize_script('globe-script', 'globeData', array(
            'themeUrl' => get_template_directory_uri()
        ));
    }
}
add_action('wp_enqueue_scripts', 'enqueue_globe_assets');
