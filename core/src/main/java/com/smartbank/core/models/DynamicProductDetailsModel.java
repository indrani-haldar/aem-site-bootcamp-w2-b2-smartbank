package com.smartbank.core.models;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

import javax.annotation.PostConstruct;

import org.apache.sling.api.SlingHttpServletRequest;
import org.apache.sling.api.resource.Resource;
import org.apache.sling.models.annotations.DefaultInjectionStrategy;
import org.apache.sling.models.annotations.Model;
import org.apache.sling.models.annotations.injectorspecific.SlingObject;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import com.adobe.cq.dam.cfm.ContentElement;
import com.adobe.cq.dam.cfm.ContentFragment;

/**
 * Renders one product from the "Product Info" content fragments in /content/dam/smartbank/cf.
 * The fragment is selected with ?product=&lt;slug&gt; (or a /&lt;slug&gt; suffix); the slug is the in lower case with dashes, e.g. "Personal Loan" -> personal-loan.
 */
@Model(adaptables = SlingHttpServletRequest.class, defaultInjectionStrategy = DefaultInjectionStrategy.OPTIONAL)
public class DynamicProductDetailsModel {
    private static final Logger LOG = LoggerFactory.getLogger(DynamicProductDetailsModel.class);
    private static final String CF_ROOT = "/content/dam/smartbank/cf";
    private static final String DEFAULT_CTA_LINK = "/content/smartbank/us/en/contact.html";

    @SlingObject
    private SlingHttpServletRequest request;
    @SlingObject
    private Resource resource;

    private String plan = "";
    private String description = "";
    private String image = "";
    private String ctaLabel = "Apply Now";
    private String ctaLink = DEFAULT_CTA_LINK;
    private List<String> benefits = Collections.emptyList();
    private List<Tab> tabs = Collections.emptyList();
    private boolean valid;

    public static final class Tab {
        private final String id;
        private final String title;
        private final String content;

        Tab(String id, String title, String content) {
            this.id = id;
            this.title = title;
            this.content = content;
        }

        public String getId() { return id; }
        public String getTitle() { return title; }
        public String getContent() { return content; }
    }

    @PostConstruct
    protected void init() {
        String slug = slug(request.getParameter("product"));
        if (slug.isEmpty() && request.getRequestPathInfo().getSuffix() != null) {
            slug = slug(request.getRequestPathInfo().getSuffix());
        }
        if (slug.isEmpty()) {
            return;
        }
        Resource folder = request.getResourceResolver().getResource(CF_ROOT);
        if (folder == null) {
            LOG.warn("Content fragment folder is missing or inaccessible: {}", CF_ROOT);
            return;
        }
        for (Resource child : folder.getChildren()) {
            ContentFragment fragment = child.adaptTo(ContentFragment.class);
            if (fragment != null && slug.equals(slug(planOf(fragment)))) {
                plan = planOf(fragment);
                description = value(fragment, "description");
                benefits = benefits(fragment);
                tabs = tabs(fragment);
                String imagePath = value(fragment, "productImage");
                image = SmartBankModel.image(imagePath.isEmpty() ? value(fragment, "image") : imagePath);
                String label = value(fragment, "ctaLabel");
                ctaLabel = label.isEmpty() ? ctaLabel : label;
                String link = SmartBankModel.link(value(fragment, "ctaLink"));
                ctaLink = link.isEmpty() ? ctaLink : link;
                valid = true;
                return;
            }
        }
        LOG.debug("No content fragment found for product '{}'", slug);
    }

    private static String slug(String value) {
        if (value == null) {
            return "";
        }
        return value.trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-+|-+$", "");
    }

    private static String planOf(ContentFragment fragment) {
        String title = value(fragment, "title");
        return title.isEmpty() ? value(fragment, "plan") : title;
    }

    private static String value(ContentFragment fragment, String name) {
        ContentElement element = fragment.getElement(name);
        return element == null || element.getContent() == null ? "" : element.getContent().trim();
    }

    private static List<String> benefits(ContentFragment fragment) {
        ContentElement element = fragment.getElement("benefits");
        if (element == null) {
            return Collections.emptyList();
        }
        Object raw = element.getValue() == null ? null : element.getValue().getValue();
        List<String> lines = raw instanceof String[]
                ? Arrays.asList((String[]) raw)
                : Arrays.asList(value(fragment, "benefits").split("\\r?\\n"));
        List<String> result = new ArrayList<>();
        for (String line : lines) {
            String text = line.replaceFirst("^\\s*[\\u2713\\u2714]\\s*", "").trim();
            if (!text.isEmpty()) {
                result.add(text);
            }
        }
        return Collections.unmodifiableList(result);
    }

    private static List<Tab> tabs(ContentFragment fragment) {
        String[][] definitions = {
                {"Overview", "productOverview", "overview"},
                {"Benefits", "productBenefits", "detailedBenefits"},
                {"Eligibility", "productEligibility", "eligibility"},
                {"Fees", "productFees", "fees"}};
        List<Tab> result = new ArrayList<>();
        for (String[] definition : definitions) {
            for (int i = 1; i < definition.length; i++) {
                String content = value(fragment, definition[i]);
                if (!content.isEmpty()) {
                    result.add(new Tab(definition[0].toLowerCase(Locale.ROOT), definition[0], content));
                    break;
                }
            }
        }
        return Collections.unmodifiableList(result);
    }

    public boolean isValid() { return valid; }
    public List<Tab> getTabs() { return tabs; }
    public String getPlan() { return plan; }
    public String getDescription() { return description; }
    public List<String> getBenefits() { return benefits; }
    public String getImage() { return image; }
    public String getCtaLabel() { return ctaLabel; }
    public String getCtaLink() { return ctaLink; }
}
