describe('SmartBank customer login', () => {
    const login = '/content/smartbank/us/en/login.html?wcmmode=disabled'

    function visit (path) {
        cy.visit(path, {
            auth: {
                username: Cypress.env('AEM_AUTHOR_USERNAME'),
                password: Cypress.env('AEM_AUTHOR_PASSWORD')
            }
        })
    }

    beforeEach(() => visit(login))

    it('uses the shared site layout and readable controls on desktop and mobile', () => {
        cy.get('#sb-header').should('have.length', 1)
        cy.get('#sb-footer').should('have.length', 1)
        cy.get('.company-header').should('not.exist')
        cy.get('h1').should('have.length', 1)
        ;[[1440, 900], [768, 1024], [390, 844], [320, 740]].forEach(([width, height]) => {
            cy.viewport(width, height)
            cy.get('[name="username"]').should('be.visible').then($input => {
                expect(parseFloat($input.css('font-size'))).to.be.at.least(16)
                expect($input[0].getBoundingClientRect().height).to.be.at.least(44)
            })
            cy.get('[data-sb-login] button').then($button => {
                expect($button[0].getBoundingClientRect().height).to.be.at.least(44)
            })
            cy.document().then(document => {
                expect(document.documentElement.scrollWidth).to.be.at.most(width)
            })
        })
    })

    it('rejects invalid credentials and clears the password field', () => {
        cy.get('[name="username"]').type('nonexistent-smartbank-test-user')
        cy.get('[name="password"]').type('invalid-test-password', { log: false })
        cy.get('[data-sb-login] button').click()
        cy.get('[data-sb-message]').should('contain', 'username or password is incorrect')
        cy.get('[name="password"]').should('have.value', '')
    })
})
